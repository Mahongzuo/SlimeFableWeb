# Windows PowerShell -STA. Invisible WebView2 controller with a separate test profile.
param([string]$Build='.cache/model-pack/slim',
      [string]$Sdk="$env:ProgramFiles\Microsoft Visual Studio\2022\Community\Common7\IDE\PrivateAssemblies")
$ErrorActionPreference='Stop'
$root=(Resolve-Path $Build).Path
$module=(Get-ChildItem "$root\assets" -Filter '*.js' | Select-String 'model-pool-' -List | Select-Object -First 1).Filename
if(!$module){throw 'No model module'}
Add-Type -AssemblyName System.Windows.Forms
$env:PATH="$Sdk;$env:PATH"
Add-Type -Path "$Sdk\Microsoft.Web.WebView2.Core.dll"
function Wait-WebTask($task){
  $deadline=[DateTime]::UtcNow.AddSeconds(30)
  while(!$task.IsCompleted){
    [System.Windows.Forms.Application]::DoEvents()
    if([DateTime]::UtcNow -gt $deadline){throw 'WebView2 timeout'}
    Start-Sleep -Milliseconds 10
  }
  $task.GetAwaiter().GetResult()
}
$form=New-Object System.Windows.Forms.Form
try {
  $profile=Join-Path (Get-Location) '.cache\model-pack\webview-test'
  $env2=Wait-WebTask ([Microsoft.Web.WebView2.Core.CoreWebView2Environment]::CreateAsync($null,$profile,$null))
  $ctl=Wait-WebTask ($env2.CreateCoreWebView2ControllerAsync($form.Handle))
  $ctl.IsVisible=$false
  $web=$ctl.CoreWebView2
  $web.SetVirtualHostNameToFolderMapping('tauri.localhost',$root,'DenyCors')
  $null=Wait-WebTask ($web.AddScriptToExecuteOnDocumentCreatedAsync('Element.prototype.requestPointerLock=()=>Promise.resolve()'))
  $web.Navigate('https://tauri.localhost/forms/sword-cuts.json')
  for($i=0;$i -lt 80;$i++){
    [System.Windows.Forms.Application]::DoEvents()
    if((Wait-WebTask ($web.ExecuteScriptAsync('location.origin'))) -eq '"https://tauri.localhost"'){break}
    Start-Sleep -Milliseconds 80
  }
  $js=@"
  (async()=>{
    const module=await import('/assets/$module');
    const Loader=Object.values(module).find(x=>x?.prototype?.load?.toString().includes('document.baseURI'));
    const load=new Loader(),results=[];
    for(const path of ['/models/invasion/mantis.glb','/forms/Phoebe.glb','/models/ranch/capybara.glb']){
      const data=await load.loadAsync(path);
      results.push([path,data.scene.children.length,data.animations.length]);
    }
    window.DecompressionStream=undefined;
    const other=await load.loadAsync('/models/invasion/mantis-mid.glb');
    window.answer={results,fallback:other.animations.length};
  })().catch(e=>window.answer={error:String(e),details:e.stack})
"@
  $null=Wait-WebTask ($web.ExecuteScriptAsync($js))
  for($i=0;$i -lt 240;$i++){
    [System.Windows.Forms.Application]::DoEvents()
    $result=Wait-WebTask ($web.ExecuteScriptAsync('window.answer'))
    if($result -and $result -ne 'null'){break}
    Start-Sleep -Milliseconds 100
  }
  $env2.BrowserVersionString
  $result
  if(!($result|ConvertFrom-Json).fallback){throw 'Asset check failed'}
} finally {
  if($ctl){$ctl.Close()}
  $form.Dispose()
}
