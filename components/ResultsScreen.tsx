import React, { useState, useEffect, useRef } from 'react';
import { Question, UserResponse, Report, Language, User, AssessmentConfig } from '../types';
import { TRANSLATIONS } from '../constants';
import { analyzeAnswers } from '../services/geminiService';

declare const jspdf: any;
declare const html2canvas: any;

interface ResultsScreenProps {
  assessmentConfig: AssessmentConfig;
  questions: Question[];
  responses: UserResponse[];
  onRestart: () => void;
  language: Language;
  user: User;
}

const ScoreDonutChart = ({ score, scoreColorClass }: { score: number, scoreColorClass: string }) => {
    const size = 160;
    const strokeWidth = 12;
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (score / 100) * circumference;

    return (
        <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
            <svg className="absolute top-0 left-0" width={size} height={size}>
                <circle
                    className="text-gray-200"
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    fill="transparent"
                    r={radius}
                    cx={size / 2}
                    cy={size / 2}
                />
                <circle
                    className={scoreColorClass}
                    stroke="currentColor"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    fill="transparent"
                    r={radius}
                    cx={size / 2}
                    cy={size / 2}
                    style={{
                        strokeDasharray: circumference,
                        strokeDashoffset: offset,
                        transition: 'stroke-dashoffset 1s ease-out',
                        transform: 'rotate(-90deg)',
                        transformOrigin: '50% 50%',
                    }}
                />
            </svg>
            <div className="text-center">
                <p className={`text-4xl font-bold ${scoreColorClass}`}>{Math.round(score)}<span className="text-2xl">%</span></p>
            </div>
        </div>
    );
};


const CompetencyChart = ({ scores, language }: { scores: Report['competencyScores'], language: Language }) => {
  if (!scores || scores.length === 0) return null;
  const T = TRANSLATIONS[language];

  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200 h-full">
      <h3 className="text-xl font-semibold text-gray-800 mb-4">{T.competencyBreakdown}</h3>
      <div className="space-y-4">
        {scores.map(({ competency, score }) => (
          <div key={competency}>
            <div className="flex justify-between mb-1">
              <span className="text-base font-medium text-gray-700">{competency}</span>
              <span className="text-sm font-medium text-blue-700">{score}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div className="bg-gradient-to-r from-blue-400 to-blue-600 h-2.5 rounded-full" style={{ width: `${score}%`, transition: 'width 1s ease-out' }}></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ReportSection = ({ title, content, icon, colorClass }: { title: string, content: string, icon: React.ReactNode, colorClass: string }) => (
    <div className="bg-white p-6 rounded-lg border border-gray-200">
        <div className="flex items-center gap-3 mb-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${colorClass.replace('text-', 'bg-').replace('700', '100')}`}>
                {icon}
            </div>
            <h3 className={`text-xl font-semibold ${colorClass}`}>{title}</h3>
        </div>
        <p className="text-gray-600 whitespace-pre-wrap leading-relaxed">{content}</p>
    </div>
);


const ResultsScreen: React.FC<ResultsScreenProps> = ({ assessmentConfig, questions, responses, onRestart, language, user }) => {
  const [report, setReport] = useState<Report | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const T = TRANSLATIONS[language];

  useEffect(() => {
    const fetchAnalysis = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const analysis = await analyzeAnswers(assessmentConfig.jobTitle, questions, responses, language, assessmentConfig.assessmentType);
        setReport(analysis);
      } catch (err) {
        setError('Failed to generate detailed analysis.');
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    
    fetchAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadPdf = () => {
    const reportElement = reportRef.current;
    if (!reportElement || !report) return;

    html2canvas(reportElement, { scale: 2, useCORS: true, backgroundColor: '#F9FAFB' }).then((canvas: any) => {
      const imgData = canvas.toDataURL('image/png');
      const { jsPDF } = jspdf;
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      
      pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
      pdf.save(`AI_Interview_Report_${user.name.replace(' ', '_')}.pdf`);
    });
  };

  const scoreColorClass = report && report.totalScore >= 80 ? 'text-green-500' : report && report.totalScore >= 50 ? 'text-yellow-500' : 'text-red-500';

  return (
    <div className="flex flex-col h-full animate-fade-in">
      {isLoading && (
        <div className="flex flex-col items-center justify-center flex-grow">
          <svg className="animate-spin h-8 w-8 text-blue-500 mb-3" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="text-gray-500">{T.generatingReport}</p>
        </div>
      )}

      {error && <div className="text-center text-red-500 bg-red-50 p-4 rounded-lg">{error}</div>}

      {report && !isLoading && (
        <>
          <div ref={reportRef} className="p-6 bg-gray-50 rounded-lg">
             <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-gray-800">{T.results}</h1>
            </div>

            <div className="bg-white p-4 rounded-lg border border-gray-200 mb-6 text-start">
                <h3 className="text-xl font-semibold text-gray-800 mb-3">{T.candidateDetails}</h3>
                <div className="flex items-center space-x-4 rtl:space-x-reverse">
                    {user.picture ? 
                      <img src={user.picture} alt={user.name} className="w-16 h-16 rounded-full border-2 border-white shadow-lg" />
                      : <div className="w-16 h-16 rounded-full bg-blue-500 text-white flex items-center justify-center text-2xl font-bold shadow-lg">{user.name.charAt(0)}</div>
                    }
                    <div>
                        <p className="font-bold text-gray-800 text-lg">{user.name}</p>
                        <p className="text-gray-600">{user.email}</p>
                        <p className="text-gray-600 mt-1 font-medium">{assessmentConfig.jobTitle}</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
              <div className="lg:col-span-1 flex flex-col items-center justify-center text-center bg-white border border-gray-200 p-6 rounded-lg">
                <h2 className="text-lg font-medium text-gray-600 mb-2">{T.totalScore}</h2>
                <ScoreDonutChart score={report.totalScore} scoreColorClass={scoreColorClass} />
              </div>
              <div className="lg:col-span-2">
                <CompetencyChart scores={report.competencyScores} language={language}/>
              </div>
            </div>
            <div className="space-y-6">
                <ReportSection 
                    title={T.strengths}
                    content={report.strengths}
                    colorClass="text-green-700"
                    icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" /></svg>}
                />
                 <ReportSection 
                    title={T.weaknesses}
                    content={report.weaknesses}
                    colorClass="text-red-700"
                    icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 17h8m0 0V9m0 8l-8-8-4 4-6-6" /></svg>}
                />
                 <ReportSection 
                    title={T.recommendations}
                    content={report.recommendations}
                    colorClass="text-blue-700"
                    icon={<svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" /></svg>}
                />
            </div>
          </div>
          <div className="mt-8 text-center flex gap-4 justify-center">
            <button onClick={onRestart} className="flex items-center gap-2 bg-blue-600 text-white font-bold py-3 px-8 rounded-lg hover:bg-blue-700 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5M4 4l16 16" /></svg>
              {T.restart}
            </button>
            <button onClick={handleDownloadPdf} className="flex items-center gap-2 bg-gray-700 text-white font-bold py-3 px-8 rounded-lg hover:bg-gray-800 transition-colors duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500">
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
              {T.downloadPdf}
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default ResultsScreen;