import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'node:fs'
export default defineConfig({base:'./',plugins:[react(),{
 name:'public-study-preview',
 configureServer(server){
 const guide=JSON.parse(fs.readFileSync('public/data/study-guide.json','utf8'))
 server.middlewares.use('/__student_v1/materials.json',(_,res)=>{
 res.setHeader('Content-Type','application/json')
 res.end(JSON.stringify({...guide,visibility:'local-preview'}))
 })
 }
}]})