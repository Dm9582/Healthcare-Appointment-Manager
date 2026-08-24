import axios from 'axios';
const api = axios.create({ baseURL: 'http://localhost:4000', headers: { 'Content-Type':'application/json' } });
api.interceptors.request.use(cfg=>{
  const token=localStorage.getItem('token');
  if(token) (cfg.headers as any).Authorization=`Bearer ${token}`;
  return cfg;
});
export default api;
