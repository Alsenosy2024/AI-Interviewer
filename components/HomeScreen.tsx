import React, { useState } from 'react';
import { Language, User } from '../types';
import { TRANSLATIONS } from '../constants';
import LanguageToggle from './LanguageToggle';

interface HomeScreenProps {
  onStart: (user: User) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
}

const AppLogo = () => (
    <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" className="mx-auto mb-4 text-blue-600">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z" fill="currentColor"/>
        <path d="M12 12m-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0" fill="currentColor" fillOpacity="0.3"/>
        <path d="M12 8c-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4-1.79-4-4-4zm0 6c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2z" fill="currentColor"/>
    </svg>
);


const HomeScreen: React.FC<HomeScreenProps> = ({ onStart, language, setLanguage }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const T = TRANSLATIONS[language];

  const handleStartClick = () => {
    if (!name.trim() || !email.trim()) {
      setError(language === 'en' ? 'Please fill in all fields.' : 'يرجى ملء جميع الحقول.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
        setError(language === 'en' ? 'Please enter a valid email address.' : 'يرجى إدخال بريد إلكتروني صالح.');
        return;
    }
    setError('');
    onStart({ name, email });
  };

  return (
    <div className="flex flex-col items-center justify-center text-center h-full animate-fade-in">
      <div className="absolute top-6 right-6">
        <LanguageToggle language={language} setLanguage={setLanguage} />
      </div>
      <AppLogo />
      <h1 className="text-4xl md:text-5xl font-bold text-gray-800">{T.welcome}</h1>
      <p className="mt-4 text-lg text-gray-500 max-w-md">{T.welcomeSub}</p>
      
      <form onSubmit={(e) => { e.preventDefault(); handleStartClick(); }} className="mt-10 w-full max-w-sm text-start">
        <div className="mb-4 relative">
            <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">{T.name}</label>
            <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none top-7">
              <svg className="w-4 h-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 20">
                <path d="M10 0a10 10 0 1 0 10 10A10.011 10.011 0 0 0 10 0Zm0 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm0 13a8.949 8.949 0 0 1-4.951-1.488A3.5 3.5 0 0 1 9 13h2a3.5 3.5 0 0 1 3.951 3.512A8.949 8.949 0 0 1 10 18Z"/>
              </svg>
            </div>
            <input 
              type="text" 
              id="name" 
              value={name} 
              onChange={(e) => setName(e.target.value)} 
              className="w-full ps-10 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
              required 
            />
        </div>
        <div className="mb-6 relative">
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">{T.email}</label>
            <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none top-7">
              <svg className="w-4 h-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="currentColor" viewBox="0 0 20 16">
                <path d="m10.036 8.278 9.258-7.79A1.979 1.979 0 0 0 18 0H2A1.987 1.987 0 0 0 .641.541l9.395 7.737Z"/>
                <path d="M11.241 9.817c-.36.275-.801.425-1.255.427-.428 0-.845-.138-1.187-.395L0 2.6V14a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V2.5l-8.759 7.317Z"/>
              </svg>
            </div>
            <input 
              type="email" 
              id="email" 
              value={email} 
              onChange={(e) => setEmail(e.target.value)} 
              className="w-full ps-10 p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" 
              required 
            />
        </div>
        
        {error && <p className="text-red-500 text-sm mb-4 text-center">{error}</p>}

        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-blue-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          {T.start}
          <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d={language === 'ar' ? "M10 19l-7-7m0 0l7-7m-7 7h18" : "M14 5l7 7m0 0l-7 7m7-7H3"} />
          </svg>
        </button>
      </form>
    </div>
  );
};

export default HomeScreen;