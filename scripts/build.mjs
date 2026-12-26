import {mkdirSync,copyFileSync,readdirSync,lstatSync} from 'node:fs'
const webDir=new URL('../web/',import.meta.url)
const publicDir=new URL('../public/',import.meta.url)
const assets=['index.html','cloud.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
mkdirSync(publicDir,{recursive:true})
if(!lstatSync(publicDir).isDirectory())throw Error('Use a regular public directory.')
for(const file of readdirSync(publicDir)){
  if(!assets.includes(file)||!lstatSync(new URL(file,publicDir)).isFile())
    throw Error('Unexpected public files. Start with a clean download before deploying.')
}
for(const file of assets)copyFileSync(new URL(file,webDir),new URL(file,publicDir))
