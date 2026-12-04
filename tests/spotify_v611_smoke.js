/* Isolated web-shell integration test; no account or network access. */
const assert = require('node:assert/strict');
const fs = require('fs');
const vm = require('vm');
const source = fs.readFileSync(require('path').resolve(__dirname,'../public/native-streaming.js'),'utf8');
const handlers = {};
const urls = [];
const stored = new Map([['trackroom.stream.provider','spotify']]);
const sandbox = {
  navigator:{userAgent:'TRACKROOMAndroid/0.1'},
  document:{documentElement:{classList:{add(){}}},querySelectorAll:()=>[],addEventListener(n, cb){handlers['document:'+n]=cb},hidden:false},
  window:{location:{assign(u){urls.push(u)}},dispatchEvent(evt){handlers['window:'+evt.type]?.(evt)},addEventListener(n,cb){handlers['window:'+n]=cb},TrackroomPauseLocalPreview(){}},
  localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)},
  URLSearchParams, CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts?.detail}},
  setInterval(){return 1},console,Date
};
vm.runInNewContext(source,sandbox);
const api=sandbox.window.TrackroomStreaming;
assert(api.enabled);
assert.equal(api.preferred(),'spotify');
const html=api.controls({title:'METEOR',artist:'창모'});
assert.match(html,/data-spotify-tools/);
assert.match(html,/data-media-permission/);
assert.match(html,/data-trackroom-stream-play/);
api.send('connect',{provider:'spotify'});
assert.match(urls.pop(),/^trackroom-native:\/\/media\?action=connect&provider=spotify$/);
api.play({title:'METEOR',artist:'창모',musicUrl:'https://music.apple.com/kr/album/test'},'spotify');
assert.match(urls.pop(),/^trackroom-native:\/\/play\?provider=spotify&title=METEOR/);
const observed=Date.now()-1500;
sandbox.window.dispatchEvent(new sandbox.CustomEvent('trackroom:media-session',{detail:{
  provider:'spotify', permission:true, connected:true, title:'METEOR',artist:'창모',
  durationMs:200000,positionMs:45000,observedAtMs:observed,state:'playing'
}}));
const state=api.state();
assert(state.positionMs>=46000 && state.positionMs<=47000);
assert.equal(state.title,'METEOR');
console.log('TRACKROOM Spotify web bridge smoke passed');
