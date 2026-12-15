const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('js/public-media.js','utf8');
const base='https://media.example.com/picspeak/releases/'+'a'.repeat(64)+'/';
function context(config){
  let errorHandler;
  const window={PICSPEAK_PUBLIC_MEDIA:config,document:{addEventListener:(name,fn,capture)=>{if(name==='error'&&capture)errorHandler=fn;}}};
  vm.runInNewContext(source,{window,URL});
  return {window,errorHandler};
}
test('unconfigured release keeps all local URLs',()=>{
  const {window}=context(null);
  assert.equal(window.picSpeakMediaUrl('assets/images/301.webp'),'assets/images/301.webp');
});
test('only published allowlisted paths use direct custom CDN URLs',()=>{
  const {window}=context({base,paths:['assets/images/301.webp','assets/home/main-hd.00.bin','private/student.png']});
  assert.equal(window.picSpeakMediaUrl('assets/images/301.webp'),base+'assets/images/301.webp');
  assert.equal(window.picSpeakMediaUrl('assets/home/main-hd.00.bin'),base+'assets/home/main-hd.00.bin');
  assert.equal(window.picSpeakMediaUrl('assets/images/302.webp'),'assets/images/302.webp');
  assert.equal(window.picSpeakMediaUrl('private/student.png'),'private/student.png');
  assert.equal(window.picSpeakMediaUrl('assets/images/../private.png'),'assets/images/../private.png');
  assert.equal(window.picSpeakMediaUrl('https://other.example/media.png'),'https://other.example/media.png');
});
test('reject unverified development host and API endpoint',()=>{
  for(const host of ['https://abc.r2.dev','https://abc.r2.cloudflarestorage.com','http://media.example.com']){
    const {window}=context({base:host+'/picspeak/releases/'+'a'.repeat(64)+'/',paths:['assets/images/301.webp']});
    assert.equal(window.picSpeakMediaUrl('assets/images/301.webp'),'assets/images/301.webp');
  }
});
test('image error retries the local path once and preserves existing handler for local failure',()=>{
  const {errorHandler}=context({base,paths:['assets/images/301.webp']});
  const img={tagName:'IMG',src:base+'assets/images/301.webp'};
  let stops=0;
  const event={target:img,stopImmediatePropagation:()=>stops++};
  errorHandler(event);
  assert.equal(img.src,'assets/images/301.webp');
  errorHandler(event);
  assert.equal(stops,1);
});
