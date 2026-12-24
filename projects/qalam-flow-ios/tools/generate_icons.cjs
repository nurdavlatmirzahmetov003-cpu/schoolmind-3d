const fs=require('node:fs'),path=require('node:path');
const sharp=require('C:/Users/USER/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/sharp');
const root=path.resolve(__dirname,'..'),svg=fs.readFileSync(path.join(root,'web/dist/assets/icon.svg'));
(async()=>{
  for(const size of [192,512])await sharp(svg).resize(size,size).png().toFile(path.join(root,`web/dist/assets/icon-${size}.png`));
  // Maskable icon keeps the journal inside the central safe circle.
  const small=await sharp(svg).resize(360,360).png().toBuffer();
  await sharp({create:{width:512,height:512,channels:4,background:'#7A73D8'}}).composite([{input:small,left:76,top:76}]).png().toFile(path.join(root,'web/dist/assets/icon-maskable.png'));
  const nativeSvg=svg.toString().replace('rx="228"','rx="0"');
  await sharp(Buffer.from(nativeSvg)).resize(1024,1024).flatten({background:'#7A73D8'}).png().toFile(path.join(root,'ios/QalamFlow/Assets.xcassets/AppIcon.appiconset/AppIcon.png'));
  console.log('4 app icons generated');
})();
