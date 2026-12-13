import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import basicSsl from "@vitejs/plugin-basic-ssl";

// https://vite.dev/config/
export default defineConfig(({mode})=>({
  plugins: [react(), mode==="lan" && basicSsl()].filter(Boolean),
  server:{
    host: mode==="lan",
    proxy: {
      '/api':'http://localhost:5122',
      '/hubs':{target:'http://localhost:5122', ws:true}
    }
  }
}));
