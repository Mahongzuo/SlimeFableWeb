use serde_json::{json, Value};
use std::{
    collections::BTreeSet,
    fs,
    io::Write,
    path::{Path, PathBuf},
    sync::Mutex,
};
use tauri::http::{Request, Response};
type Result<T> = std::result::Result<T, String>;
const LIMIT: usize = 32 * 1024 * 1024;

#[cfg(all(feature = "steam", feature = "steam-qa"))]
compile_error!("Cannot mix a Steam release with a test identity");

fn replace(path: &Path, bytes: &[u8]) -> Result<()> {
    let mut tmp =
        tempfile::NamedTempFile::new_in(path.parent().unwrap()).map_err(|e| e.to_string())?;
    tmp.write_all(bytes)
        .and_then(|_| tmp.as_file().sync_all())
        .map_err(|e| e.to_string())?;
    tmp.persist(path).map_err(|e| e.to_string())?;
    Ok(())
}
fn read(path: &Path) -> Result<Option<Vec<u8>>> {
    match fs::read(path) {
        Ok(data) => Ok(Some(data)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

struct Profile {
    _lock: fs::File,
    root: PathBuf,
    account: String,
    online: bool,
    ids: BTreeSet<String>,
    #[cfg(feature = "steam")]
    client: steamworks::Client,
}
impl Profile {
    fn open() -> Result<Self> {
        #[cfg(feature = "steam")]
        let (client, account, online, root) = {
            let client = steamworks::Client::init().map_err(|e| format!("{e:?}"))?;
            let expected = option_env!("SLIME_STEAM_APP_ID")
                .unwrap_or("")
                .parse::<u32>()
                .map_err(|_| "appid")?;
            if expected == 0 || client.utils().app_id().0 != expected {
                return Err("appid".into());
            }
            let account = client.user().steam_id().raw();
            if account == 0 {
                return Err("no account".into());
            }
            let online = client.user().logged_on();
            let root = PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or("profile")?)
                .join("SlimeFable/Steam");
            (client, account.to_string(), online, root)
        };
        #[cfg(feature = "steam-qa")]
        let (account, online, root) = {
            let account = std::env::var("SLIME_QA_ACCOUNT").map_err(|_| "no test account")?;
            if !matches!(account.as_str(), "qa1" | "qa2") {
                return Err("bad test account".into());
            }
            (
                account,
                std::env::var_os("SLIME_QA_OFFLINE").is_none(),
                PathBuf::from(std::env::var_os("SLIME_QA_ROOT").ok_or("test root")?),
            )
        };
        let root = root.join(&account);
        fs::create_dir_all(root.join("Save")).map_err(|e| e.to_string())?;
        let lock = fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(false)
            .open(root.join("profile.lock"))
            .map_err(|e| e.to_string())?;
        fs2::FileExt::try_lock_exclusive(&lock).map_err(|_| "locked")?;
        let catalog: Value =
            serde_json::from_str(include_str!("../../docs/steam/achievements.json")).unwrap();
        let ids = catalog
            .as_array()
            .unwrap()
            .iter()
            .map(|v| v["id"].as_str().unwrap().to_owned())
            .collect();
        Ok(Self {
            _lock: lock,
            account,
            root,
            ids,
            online,
            #[cfg(feature = "steam")]
            client,
        })
    }
    fn validate(&self, value: &Value) -> Result<()> {
        let save = &value["progress"];
        if value["account"] != self.account
            || value["schema"] != 1
            || save["v"] != 2
            || save["meta"]["schema"] != 2
            || !save["meta"]["revision"].is_u64()
            || !save["life"].is_object()
            || !save["completed"].is_array()
            || !save["souvenirs"].is_array()
        {
            return Err("invalid".into());
        }
        if let Some(map) = save["worldAtlas"]["districts"].as_object() {
            for id in map.keys() {
                if !save["steamDistricts"][id]["home"].is_object()
                    || !save["steamDistricts"][id]["plots"].is_object()
                {
                    return Err("district".into());
                }
            }
        }
        Ok(())
    }
    fn decode(&self, bytes: &[u8]) -> Result<Value> {
        if bytes.len() > LIMIT {
            return Err("size".into());
        }
        let value = serde_json::from_slice(bytes).map_err(|_| "invalid")?;
        self.validate(&value)?;
        Ok(value)
    }
    fn allow_recovery(&self, current: Option<&[u8]>) -> bool {
        let Some(bytes) = current else { return true };
        if bytes.len() > LIMIT {
            return false;
        }
        let Ok(v) = serde_json::from_slice::<Value>(bytes) else {
            return true;
        };
        v["account"] == self.account
            && v["schema"] == 1
            && v["progress"]["v"] == 2
            && v["progress"]["meta"]["schema"] == 2
            && self.validate(&v).is_err()
    }
    fn handle(&self, op: &str, body: &[u8]) -> Result<Value> {
        #[cfg(feature = "steam")]
        if self.client.user().steam_id().raw().to_string() != self.account {
            return Err("account".into());
        }
        let path = self.root.join("Save/progress.json");
        let backup = self.root.join("previous.json");
        let snapshot = self.root.join("device.json");
        let current = read(&path)?;
        let decode = |data: &[u8]| self.decode(data);
        match op {
            "/load" => {
                let prev = read(&backup)?.and_then(|b| decode(&b).ok());
                let local = read(&snapshot)?.and_then(|b| decode(&b).ok());
                let save = current.as_deref().map(decode).transpose();
                if save.is_err() && !self.allow_recovery(current.as_deref()) {
                    return Err("unsupported".into());
                }
                if save.is_err() || current.is_none() && (local.is_some() || prev.is_some()) {
                    return Ok(
                        json!({"error":"damaged","recoverable":local.is_some()||prev.is_some()}),
                    );
                }
                if current.is_none() && !self.online {
                    return Err("offline".into());
                }
                let save = save?;
                if let (Some(local), Some(cloud)) = (&local, &save) {
                    if local != cloud {
                        // Keep the last valid state from this PC outside Auto-Cloud.
                        replace(
                            &self.root.join("before-sync.json"),
                            &serde_json::to_vec(local).unwrap(),
                        )?;
                        replace(&snapshot, current.as_ref().unwrap())?;
                    }
                } else if let Some(raw) = &current {
                    replace(&snapshot, raw)?;
                }
                let before =
                    read(&self.root.join("before-sync.json"))?.and_then(|b| decode(&b).ok());
                Ok(
                    json!({"progress":save.map(|v|v["progress"].clone()),"backup":prev.map(|v|v["progress"].clone()),"device":before.map(|v|v["progress"].clone())}),
                )
            }
            "/recover" => {
                if !self.allow_recovery(current.as_deref()) {
                    return Err("valid".into());
                }
                let raw = [&snapshot, &backup]
                    .into_iter()
                    .filter_map(|p| read(p).ok().flatten())
                    .find(|v| decode(v).is_ok())
                    .ok_or("missing")?;
                if let Some(old) = current {
                    replace(&self.root.join("damaged.json"), &old)?
                }
                replace(&path, &raw)?;
                Ok(json!(true))
            }
            "/save" => {
                if body.len() > LIMIT {
                    return Err("size".into());
                }
                let progress: Value = serde_json::from_slice(body).map_err(|_| "invalid")?;
                let next = json!({"account":self.account,"schema":1,"progress":progress});
                self.validate(&next)?;
                let bytes = serde_json::to_vec(&next).map_err(|e| e.to_string())?;
                if bytes.len() > LIMIT {
                    return Err("size".into());
                }
                if let Some(raw) = current {
                    let prev = decode(&raw)?;
                    if prev["progress"]["meta"]["revision"].as_u64()
                        >= next["progress"]["meta"]["revision"].as_u64()
                    {
                        return Err("stale".into());
                    }
                    replace(&backup, &raw)?;
                } else if !self.online || snapshot.exists() {
                    return Err("missing".into());
                }
                replace(&path, &bytes)?;
                if let Err(e) = replace(&snapshot, &bytes) {
                    eprintln!("Snapshot: {e}");
                }
                Ok(json!(true))
            }
            "/unlock" => {
                let ids: BTreeSet<String> =
                    serde_json::from_slice(body).map_err(|_| "achievements")?;
                let saved = decode(current.as_deref().ok_or("missing")?)?;
                let recorded: BTreeSet<String> =
                    serde_json::from_value(saved["progress"]["steamAwards"].clone())
                        .map_err(|_| "awards")?;
                if !ids.is_subset(&self.ids) || !ids.is_subset(&recorded) {
                    return Err("achievement id".into());
                }
                #[cfg(feature = "steam")]
                {
                    let stats = self.client.user_stats();
                    let mut changed = false;
                    for id in ids {
                        let handle = stats.achievement(&id);
                        if !handle.get().map_err(|_| "stats")? {
                            handle.set().map_err(|_| "set")?;
                            changed = true;
                        }
                    }
                    if changed {
                        stats.store_stats().map_err(|_| "store")?;
                    }
                }
                #[cfg(feature = "steam-qa")]
                {
                    let log = self.root.join("sandbox-achievements.json");
                    let mut seen: BTreeSet<String> = read(&log)?
                        .and_then(|b| serde_json::from_slice(&b).ok())
                        .unwrap_or_default();
                    seen.extend(ids);
                    replace(&log, &serde_json::to_vec(&seen).unwrap())?;
                }
                Ok(json!(true))
            }
            _ => Err("unsupported".into()),
        }
    }
}

pub fn attach(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    let profile = Profile::open();
    #[cfg(feature = "steam")]
    if let Ok(p) = &profile {
        let client = p.client.clone();
        std::thread::spawn(move || {
            let _cb = client.register_callback(|r: steamworks::UserStatsStored| {
                if let Err(e) = r.result {
                    eprintln!("Steam StoreStats: {e:?}")
                }
            });
            loop {
                client.run_callbacks();
                std::thread::sleep(std::time::Duration::from_millis(80));
            }
        });
    }
    let state = Mutex::new(profile);
    builder.register_uri_scheme_protocol("slimevault", move |_, req: Request<Vec<u8>>| {
        let origin = "http://tauri.localhost";
        let mut response = Response::builder()
            .header("Access-Control-Allow-Origin", origin)
            .header("Cache-Control", "no-store")
            .header("Content-Type", "application/json");
        let result = if req.headers().get("Origin").and_then(|v| v.to_str().ok()) != Some(origin)
            || req.method() != "POST"
        {
            response = response.status(403);
            Err("origin".to_string())
        } else {
            state
                .lock()
                .map_err(|_| "locked".to_string())
                .and_then(|p| match &*p {
                    Ok(profile) => profile.handle(req.uri().path(), req.body()),
                    Err(e) => Err(e.clone()),
                })
        };
        response
            .body(serde_json::to_vec(&result.unwrap_or_else(|e| json!({"error":e}))).unwrap())
            .unwrap()
    })
}

#[cfg(all(test, feature = "steam-qa"))]
mod tests {
    use super::*;

    fn fixture() -> (tempfile::TempDir, Profile) {
        let tmp = tempfile::tempdir().unwrap();
        let root = tmp.path().to_path_buf();
        fs::create_dir(root.join("Save")).unwrap();
        let profile = Profile {
            _lock: fs::File::create(root.join("profile.lock")).unwrap(),
            root,
            account: "qa1".into(),
            online: true,
            ids: BTreeSet::from(["GATE_3".into()]),
        };
        (tmp, profile)
    }

    fn progress(revision: u32) -> Value {
        json!({"v":2,"meta":{"schema":2,"revision":revision},"life":{},"completed":[],"souvenirs":[],
            "steamAwards":[],"worldAtlas":{"districts":{"a":"slot"}},
            "steamDistricts":{"a":{"home":{},"plots":{},"harvest":{"tea":revision}}}})
    }

    #[test]
    fn reject_offline_creation_stale_writes_and_incomplete_districts() {
        let (_tmp, mut p) = fixture();
        p.online = false;
        assert_eq!(p.handle("/load", &[]).unwrap_err(), "offline");
        assert!(p
            .handle("/save", progress(1).to_string().as_bytes())
            .is_err());
        p.online = true;
        let save = |v: Value| p.handle("/save", v.to_string().as_bytes());
        save(progress(2)).unwrap();
        assert_eq!(save(progress(2)).unwrap_err(), "stale");
        let mut broken = progress(3);
        broken["steamDistricts"] = json!({});
        assert_eq!(save(broken).unwrap_err(), "district");
        assert!(p.handle("/unlock", br#"["GATE_3"]"#).is_err());
        save(progress(4)).unwrap();
        let stored = p.handle("/load", &[]).unwrap();
        assert_eq!(stored["backup"], progress(2));
        assert_eq!(stored["progress"], progress(4));
    }

    #[test]
    fn cloud_conflict_incompatible_account_and_explicit_recovery() {
        let (_tmp, p) = fixture();
        let path = p.root.join("Save/progress.json");
        p.handle("/save", progress(3).to_string().as_bytes())
            .unwrap();
        for (account, schema) in [("qa2", 1), ("qa1", 2)] {
            let bad = json!({"account":account,"schema":schema,"progress":progress(9)}).to_string();
            fs::write(&path, &bad).unwrap();
            assert_eq!(p.handle("/load", &[]).unwrap_err(), "unsupported");
            assert!(p.handle("/recover", &[]).is_err());
            assert_eq!(fs::read_to_string(&path).unwrap(), bad);
        }
        let remote = json!({"account":"qa1","schema":1,"progress":progress(7)});
        fs::write(&path, remote.to_string()).unwrap();
        let loaded = p.handle("/load", &[]).unwrap();
        assert_eq!(loaded["device"], progress(3));
        assert_eq!(loaded["progress"], progress(7));
        fs::write(&path, b"broken").unwrap();
        assert_eq!(p.handle("/load", &[]).unwrap()["recoverable"], true);
        p.handle("/recover", &[]).unwrap();
        assert_eq!(fs::read(p.root.join("damaged.json")).unwrap(), b"broken");
        assert_eq!(p.handle("/load", &[]).unwrap()["progress"], progress(7));
    }
}
