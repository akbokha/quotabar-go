import {mkdirSync,copyFileSync,readdirSync,lstatSync} from 'node:fs'
const assets=['index.html','cloud.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png']
mkdirSync('public',{recursive:true})
if(!lstatSync('public').isDirectory())throw Error('Use a regular public directory.')
for(const file of readdirSync('public')){
  if(!assets.includes(file)||!lstatSync('public/'+file).isFile())
    throw Error('Unexpected public files. Start with a clean download before deploying.')
}
for(const file of assets)copyFileSync(file,'public/'+file)
