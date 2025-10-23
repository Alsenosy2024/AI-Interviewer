import React, { useState, useCallback } from 'react';
import { Language, Screen, Question, UserResponse, Report, AssessmentConfig, User } from './types';
import HomeScreen from './components/HomeScreen';
import SetupScreen from './components/SetupScreen';
import AssessmentScreen from './components/AssessmentScreen';
import VerbalAssessmentScreen from './components/VerbalAssessmentScreen';
import ResultsScreen from './components/ResultsScreen';
import { generateQuestions } from './services/geminiService';

const BATCH_SIZE = 10;

const App: React.FC = () => {
  const [currentScreen, setCurrentScreen] = useState<Screen>(Screen.HOME);
  const [language, setLanguage] = useState<Language>('en');
  const [user, setUser] = useState<User | null>(null);
  const [assessmentConfig, setAssessmentConfig] = useState<AssessmentConfig | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [responses, setResponses] = useState<UserResponse[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleStart = useCallback((loggedInUser: User) => {
    setUser(loggedInUser);
    setCurrentScreen(Screen.SETUP);
  }, []);

  const handleGenerateAssessment = useCallback(async (jobTitle: string, numQuestions: number, assessmentType: 'text' | 'verbal', timerInSeconds?: number) => {
    setIsLoading(true);
    setError(null);
    setAssessmentConfig({ jobTitle, numQuestions, assessmentType, timerInSeconds });
    
    const firstBatchSize = Math.min(numQuestions, BATCH_SIZE);

    try {
      // 1. Fetch the first batch of questions
      const firstBatchQuestions = await generateQuestions(jobTitle, firstBatchSize, language, true);
      setQuestions(firstBatchQuestions);
      setCurrentScreen(Screen.ASSESSMENT);
      setIsLoading(false); // Hide loader and show assessment screen

      // 2. Fetch the remaining questions in the background
      const remainingQuestionsCount = numQuestions - firstBatchSize;
      if (remainingQuestionsCount > 0) {
        generateQuestions(jobTitle, remainingQuestionsCount, language, false)
          .then(remainingQuestions => {
            setQuestions(prevQuestions => [...prevQuestions, ...remainingQuestions]);
          })
          .catch(err => {
            console.error("Failed to load additional questions:", err);
          });
      }
    } catch (err) {
      setError('Failed to generate questions. Please try again.');
      console.error(err);
      setIsLoading(false);
    }
  }, [language]);

  const handleAssessmentFinish = useCallback((finalResponses: UserResponse[]) => {
    setResponses(finalResponses);
    // The report generation, including score, is now handled entirely by the ResultsScreen
    // to accommodate both text and verbal analysis by the AI.
    setReport({ totalScore: 0, strengths: '', weaknesses: '', recommendations: '', competencyScores: [] });
    setCurrentScreen(Screen.RESULTS);
  }, []);

  const handleRestart = useCallback(() => {
    setUser(null);
    setAssessmentConfig(null);
    setQuestions([]);
    setResponses([]);
    setReport(null);
    setError(null);
    setCurrentScreen(Screen.HOME);
  }, []);

  const renderScreen = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col items-center justify-center h-full space-y-4">
          <svg className="animate-spin h-10 w-10 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="text-lg text-gray-600">Generating your assessment...</p>
        </div>
      );
    }

    switch (currentScreen) {
      case Screen.HOME:
        return <HomeScreen onStart={handleStart} language={language} setLanguage={setLanguage} />;
      case Screen.SETUP:
        return <SetupScreen onGenerate={handleGenerateAssessment} language={language} />;
      case Screen.ASSESSMENT:
        if (assessmentConfig?.assessmentType === 'verbal') {
          return <VerbalAssessmentScreen questions={questions} onFinish={handleAssessmentFinish} language={language} timerInSeconds={assessmentConfig?.timerInSeconds} />;
        }
        return <AssessmentScreen questions={questions} onFinish={handleAssessmentFinish} language={language} timerInSeconds={assessmentConfig?.timerInSeconds} />;
      case Screen.RESULTS:
        if (!assessmentConfig || !report) return null;
        return <ResultsScreen 
          assessmentConfig={assessmentConfig}
          questions={questions}
          responses={responses}
          onRestart={handleRestart} 
          language={language}
          user={user!}
        />;
      default:
        return <HomeScreen onStart={handleStart} language={language} setLanguage={setLanguage} />;
    }
  };
  
  const dir = language === 'ar' ? 'rtl' : 'ltr';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4" dir={dir}>
      <main className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden transition-all duration-500 my-4">
        <div className="min-h-[700px] p-6 md:p-10 flex flex-col">
          {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative mb-6" role="alert">{error}</div>}
          {renderScreen()}
        </div>
      </main>
      <footer className="text-center py-4 text-gray-500/80 text-sm">
        <p>Dr. Ahmed Alsenosy - د. احمد السنوسي</p>
        <a href="https://www.linkedin.com/in/alsenosy" target="_blank" rel="noopener noreferrer" className="font-medium text-blue-600 hover:underline">
          www.linkedin.com/in/alsenosy
        </a>
      </footer>
    </div>
  );
};

export default App;