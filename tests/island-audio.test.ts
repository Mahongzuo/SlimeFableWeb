import test from 'node:test';
import assert from 'node:assert/strict';
import {arrange,songbook,tuneSeconds,type Island} from '../src/audio/score';
import {Playlist} from '../src/audio/exploration';

test('four independent island playlists, with complete playable scores',()=>{
  const melodies=new Set<string>();
  for(const songs of Object.values(songbook)){
    assert.equal(songs.length,3);
    for(const song of songs){
      melodies.add(song.a);
      assert.ok(tuneSeconds(song)>=90 && tuneSeconds(song)<=150,song.title);
      for(const section of [song.a,song.b]){
        assert.equal(section.split(' ').length,8);
        assert.ok(section.split(' ').every(bar=>/^[0-9]{1,4}$/.test(bar)));
      }
      const notes=arrange(song);
      assert.ok(notes.every((n,i)=>Number.isFinite(n.midi)&&n.level>0&&n.duration>0&&(!i||n.beat>=notes[i-1].beat)));
      assert.ok(notes.every(n=>n.beat+n.duration<=48*song.beats));
    }
  }
  assert.equal(melodies.size,12);
});
test('returning from a level in the same tab continues the island playlist',()=>{
  const values=new Map<string,string>();
  const storage={getItem:(key:string)=>values.get(key)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
  assert.equal(new Playlist(storage).next('home'),songbook.home[0]);
  assert.equal(new Playlist(storage).next('home'),songbook.home[1]);
  assert.equal(new Playlist(storage).next('cangque'),songbook.cangque[0]);
});
test('leaving an island preserves its place in its three-song rotation',()=>{
  const player=new Playlist();
  for(let round=0;round<5;round++)for(const key of Object.keys(songbook) as Island[]){
    assert.equal(player.next(key),songbook[key][round%3]);
  }
});
