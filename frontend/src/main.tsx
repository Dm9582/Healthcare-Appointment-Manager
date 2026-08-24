import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Register from './pages/Register';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import AdminDashboard from './pages/AdminDashboard';
import Landing from './pages/Landing';
import './index.css';

function Protected({role, children}:{role?:string[], children:React.ReactNode}){
  const { user }=useAuth();
  if(!user) return <Navigate to="/login" />;
  if(role && !role.includes(user.role)) return <div style={{padding:40}}>Forbidden for {user.role} — needed {role.join('/') } <Link to="/">Home</Link></div>;
  return <>{children}</>;
}
function Home(){
  const {user,logout}=useAuth();
  if(!user) return <Navigate to="/login" />;
  if(user.role==='PATIENT') return <Navigate to="/patient" />;
  if(user.role==='DOCTOR') return <Navigate to="/doctor" />;
  if(user.role==='ADMIN') return <Navigate to="/admin" />;
  return <div>Unknown role</div>;
}
ReactDOM.createRoot(document.getElementById('root')!).render(
  <AuthProvider><BrowserRouter>
    <Routes>
      <Route path="/" element={<Landing/>} />
      <Route path="/login" element={<Login/>} />
      <Route path="/register" element={<Register/>} />
      <Route path="/dashboard" element={<Protected><Home/></Protected>} />
      <Route path="/patient/*" element={<Protected role={['PATIENT','ADMIN']}><PatientDashboard/></Protected>} />
      <Route path="/doctor/*" element={<Protected role={['DOCTOR','ADMIN']}><DoctorDashboard/></Protected>} />
      <Route path="/admin/*" element={<Protected role={['ADMIN']}><AdminDashboard/></Protected>} />
    </Routes>
  </BrowserRouter></AuthProvider>
);
