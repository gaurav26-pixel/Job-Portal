import { useContext } from 'react';
import { Route, Routes, Navigate } from 'react-router-dom';
import Home from './pages/Home';
import Applyjob from './pages/Applyjob';
import Applications from './pages/Applications';
import Dashboard from './pages/Dashboard';
import ResetPassword from './pages/ResetPassword';
import RecruiterLogin from './components/RecruiterLogin';
import { AppContext } from './context/AppContext';

const App = () => {
  const { showRecruiterLogin, closeAuthModal } = useContext(AppContext);

  return (
    <div>
      {showRecruiterLogin && <RecruiterLogin onClose={closeAuthModal} />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/apply-job/:id" element={<Applyjob />} />
        <Route path="/applications" element={<Applications />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/reset-password/:token" element={<ResetPassword />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
};

export default App;