import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  role: string;
  setRole: (role: string) => void;
  login: (token: string, userData: User) => void;
  logout: () => void;
}

const defaultUser: User = {
  id: 'usr-101',
  name: 'Varun',
  email: 'varun@enterprise.com',
  role: 'System Administrator',
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
};

const AuthContext = createContext<AuthContextType>({
  user: defaultUser,
  role: 'System Administrator',
  setRole: () => {},
  login: () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(defaultUser);
  const [role, setRoleState] = useState<string>('System Administrator');

  useEffect(() => {
    const savedRole = localStorage.getItem('activeRole');
    if (savedRole) setRoleState(savedRole);
  }, []);

  const setRole = (newRole: string) => {
    setRoleState(newRole);
    localStorage.setItem('activeRole', newRole);
    if (user) {
      setUser({ ...user, role: newRole });
    }
  };

  const login = (token: string, userData: User) => {
    localStorage.setItem('token', token);
    setUser(userData);
    setRoleState(userData.role);
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, role, setRole, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
