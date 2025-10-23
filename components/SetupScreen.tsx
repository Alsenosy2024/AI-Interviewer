import React, { useState } from 'react';
import { Language } from '../types';
import { JOB_ROLES, QUESTION_COUNTS, TRANSLATIONS } from '../constants';

interface SetupScreenProps {
  onGenerate: (jobTitle: string, numQuestions: number, assessmentType: 'text' | 'verbal', timerInSeconds: number) => void;
  language: Language;
}

const SetupScreen: React.FC<SetupScreenProps> = ({ onGenerate, language }) => {
  const [selectedRoleId, setSelectedRoleId] = useState<string>(String(JOB_ROLES[0]?.id ?? ''));
  const [customJobTitle, setCustomJobTitle] = useState('');
  const [selectedNumQuestions, setSelectedNumQuestions] = useState<number>(QUESTION_COUNTS[0]);
  const [isCustomCount, setIsCustomCount] = useState(false);
  const [customCount, setCustomCount] = useState<number>(10);
  
  const T = TRANSLATIONS[language];
  const isOtherSelected = selectedRoleId === 'other';

  const getJobTitle = () => {
    if (isOtherSelected) {
      return customJobTitle.trim();
    }
    const selectedRole = JOB_ROLES.find(role => String(role.id) === selectedRoleId);
    return selectedRole ? (language === 'en' ? selectedRole.title_en : selectedRole.title_ar) : '';
  };

  const handleNumQuestionsSelect = (count: number | 'custom') => {
    if (count === 'custom') {
      setIsCustomCount(true);
      setSelectedNumQuestions(customCount);
    } else {
      setIsCustomCount(false);
      setSelectedNumQuestions(count);
    }
  };

  const handleCustomCountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let val = parseInt(e.target.value, 10);
    if (isNaN(val)) val = 0;
    
    if (val >= 0 && val <= 50) {
      setCustomCount(val);
      setSelectedNumQuestions(val);
    }
  };
  
  const handleGenerate = (assessmentType: 'text' | 'verbal') => {
    const title = getJobTitle();
    if (title && selectedNumQuestions > 0) {
      const timerInSeconds = selectedNumQuestions * 90; // 90 seconds per question
      onGenerate(title, selectedNumQuestions, assessmentType, timerInSeconds);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
      <h1 className="text-3xl md:text-4xl font-bold text-gray-800">{T.appName}</h1>
      <p className="mt-2 text-gray-500">Configure your assessment</p>
      <form onSubmit={(e) => e.preventDefault()} className="mt-8 w-full max-w-md text-start">
        <div className="mb-6">
          <label htmlFor="job-role" className="block text-sm font-medium text-gray-700 mb-2">{T.selectJob}</label>
          <select
            id="job-role"
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {JOB_ROLES.map(role => (
              <option key={role.id} value={role.id}>
                {language === 'en' ? role.title_en : role.title_ar}
              </option>
            ))}
            <option value="other">{language === 'en' ? 'Other...' : 'آخر...'}</option>
          </select>
        </div>

        {isOtherSelected && (
           <div className="mb-6 animate-fade-in">
             <label htmlFor="custom-job-title" className="block text-sm font-medium text-gray-700 mb-2">{language === 'en' ? 'Enter Job Title' : 'أدخل المسمى الوظيفي'}</label>
             <input
               type="text"
               id="custom-job-title"
               value={customJobTitle}
               onChange={(e) => setCustomJobTitle(e.target.value)}
               placeholder={language === 'en' ? 'e.g., Cloud Engineer' : 'مثال: مهندس سحابي'}
               className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
             />
           </div>
        )}

        <div className="mb-8">
          <label className="block text-sm font-medium text-gray-700 mb-2">{T.selectNumQuestions}</label>
          <div className="flex justify-center space-x-2 rtl:space-x-reverse">
            {QUESTION_COUNTS.map(count => (
              <button
                key={count}
                type="button"
                onClick={() => handleNumQuestionsSelect(count)}
                className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                  selectedNumQuestions === count && !isCustomCount ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {count}
              </button>
            ))}
             <button
                type="button"
                onClick={() => handleNumQuestionsSelect('custom')}
                className={`flex-1 py-3 px-4 rounded-lg font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                  isCustomCount ? 'bg-blue-600 text-white shadow-md' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                {T.custom}
              </button>
          </div>
           {isCustomCount && (
            <div className="mt-4 animate-fade-in">
                <label htmlFor="custom-count" className="block text-center text-sm font-medium text-gray-700 mb-2">{T.enterNumQuestions} (1-50)</label>
                <input
                    type="number"
                    id="custom-count"
                    value={customCount || ''}
                    onChange={handleCustomCountChange}
                    min="1"
                    max="50"
                    className="w-full max-w-xs mx-auto text-center px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
            </div>
          )}
        </div>
        <div className="space-y-4">
          <button type="button" onClick={() => handleGenerate('text')} className="w-full flex items-center justify-center gap-3 bg-blue-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 shadow hover:shadow-lg">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 11-2 0V4H6a1 1 0 110-2zm4 7a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1zm-1 4a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
            </svg>
            {T.generate}
          </button>
          <button
            type="button"
            onClick={() => handleGenerate('verbal')}
            className="w-full flex items-center justify-center gap-3 bg-white text-green-600 border-2 border-green-500 font-bold py-3 px-4 rounded-lg hover:bg-green-50 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 shadow-sm hover:shadow-md"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M7 4a3 3 0 016 0v6a3 3 0 11-6 0V4z" />
                <path d="M5.5 4.5a2.5 2.5 0 015 0V10a2.5 2.5 0 01-5 0V4.5z" />
                <path d="M10 12a4 4 0 00-4 4v1a1 1 0 001 1h6a1 1 0 001-1v-1a4 4 0 00-4-4z" />
            </svg>
            {T.verbalInterview}
          </button>
        </div>
      </form>
    </div>
  );
};

export default SetupScreen;