import { GoogleGenAI, Type, Modality } from "@google/genai";
import { Question, UserResponse, Language, Report } from '../types';

const questionSchema = {
    type: Type.OBJECT,
    properties: {
        questions: {
            type: Type.ARRAY,
            description: "An array of interview questions.",
            items: {
                type: Type.OBJECT,
                properties: {
                    questionText: {
                        type: Type.STRING,
                        description: "The text of the interview question.",
                    },
                    options: {
                        type: Type.ARRAY,
                        description: "An array of 4 possible answers.",
                        items: { type: Type.STRING },
                    },
                    correctAnswer: {
                        type: Type.STRING,
                        description: "The letter of the correct option (e.g., 'A', 'B', 'C', 'D').",
                    },
                    type: {
                        type: Type.STRING,
                        description: "The type of question, either 'Technical' or 'Behavioral'.",
                    },
                },
                required: ["questionText", "options", "correctAnswer", "type"],
            },
        },
    },
    required: ["questions"],
};

export const generateQuestions = async (jobTitle: string, numQuestions: number, language: Language, isFirstBatch: boolean): Promise<Question[]> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    const langInstruction = language === 'ar' ? "The questions and options must be in Arabic." : "The questions and options must be in English.";
    const foundationInstruction = isFirstBatch ? "These are the first questions, so they should cover foundational concepts clearly." : "";

    const prompt = `
      Generate ${numQuestions} highly realistic, scenario-based multiple-choice interview questions for a "${jobTitle}" candidate.
      - Each question's scenario (the 'questionText') MUST be detailed and situational, spanning at least 3-4 sentences to provide full context.
      - 50% of the questions should be technical and 50% behavioral.
      - Each question must have exactly 4 answer options (A, B, C, D).
      - The answer options must be very subtle and nuanced. All options should seem plausible, but only one is the definitively correct or best practice answer. This is crucial for testing deep expertise and critical thinking. Avoid obviously wrong answers.
      - Vary the length and structure of questions and options to be unpredictable.
      - Indicate the correct answer letter for each question.
      - ${foundationInstruction}
      - ${langInstruction}
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                responseMimeType: "application/json",
                responseSchema: questionSchema,
            },
        });

        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText);

        if (!result.questions || !Array.isArray(result.questions)) {
            throw new Error("Invalid response format from Gemini API");
        }
        
        return result.questions.map((q: Question) => ({
          ...q,
          options: q.options.map((opt, index) => `${String.fromCharCode(65 + index)}. ${opt.replace(/^[A-D][\.\)]\s*/, '')}`)
        }));

    } catch (error) {
        console.error("Error generating questions:", error);
        throw new Error("Failed to communicate with the AI model.");
    }
};

const analysisSchema = {
    type: Type.OBJECT,
    properties: {
        totalScore: {
            type: Type.NUMBER,
            description: "The final calculated score from 0 to 100 based on the quality of all answers."
        },
        strengths: {
            type: Type.STRING,
            description: "A paragraph analyzing the user's strengths based on their answers."
        },
        weaknesses: {
            type: Type.STRING,
            description: "A paragraph analyzing the user's weaknesses based on their answers."
        },
        recommendations: {
            type: Type.STRING,
            description: "A paragraph with actionable recommendations for improvement."
        },
        competencyScores: {
            type: Type.ARRAY,
            description: "An array of key competencies and the user's score (0-100) in each.",
            items: {
                type: Type.OBJECT,
                properties: {
                    competency: { type: Type.STRING },
                    score: { type: Type.NUMBER }
                },
                required: ["competency", "score"]
            }
        }
    },
    required: ['totalScore', 'strengths', 'weaknesses', 'recommendations', 'competencyScores']
};

export const analyzeAnswers = async (
    jobTitle: string,
    questions: Question[],
    responses: UserResponse[],
    language: Language,
    assessmentType: 'text' | 'verbal'
): Promise<Report> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    const langInstruction = language === 'ar' ? "The analysis must be in Arabic." : "The analysis must be in English.";
    const assessmentTypeInstruction = assessmentType === 'verbal'
        ? "The user's answers are transcribed from speech. Evaluate them as spoken, open-ended responses."
        : "The user's answers are multiple-choice selections. Evaluate their choice against the correct answer.";

    const assessmentData = questions.map((q, index) => {
        const userResponse = responses.find(r => r.questionIndex === index);
        const isCorrect = userResponse ? userResponse.selectedAnswer.trim().charAt(0).toUpperCase() === q.correctAnswer.toUpperCase() : false;
        
        return {
            question: q.questionText,
            type: q.type,
            userAnswer: userResponse?.selectedAnswer || "No answer",
            correctAnswer: q.options.find(opt => opt.startsWith(`${q.correctAnswer}.`)) || "N/A",
            isCorrect: assessmentType === 'text' ? isCorrect : undefined // Only relevant for text
        };
    });

    const prompt = `
      As an expert HR analyst and technical interviewer, provide a comprehensive evaluation of the following interview assessment for a "${jobTitle}" role.
      ${assessmentTypeInstruction}
      
      Your analysis MUST include the following, formatted as a single JSON object:
      1.  'totalScore': A final score from 0-100. For text assessments, this is based on correct answers. For verbal, it's based on the quality, relevance, and depth of the spoken answers.
      2.  'strengths': A detailed paragraph identifying clear strengths.
      3.  'weaknesses': A detailed paragraph identifying clear weaknesses.
      4.  'recommendations': Actionable, personalized recommendations for improvement.
      5.  'competencyScores': An array of 3-5 key competencies for this role (e.g., "Technical Proficiency", "Problem Solving", "Communication") and assign a score from 0-100 for each, based on the user's answers.

      ${langInstruction}

      Assessment Data:
      ${JSON.stringify(assessmentData, null, 2)}
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                responseMimeType: "application/json",
                responseSchema: analysisSchema,
            }
        });

        const jsonText = response.text.trim();
        return JSON.parse(jsonText);

    } catch (error) {
        console.error("Error analyzing answers:", error);
        throw new Error("Failed to generate the analysis report.");
    }
};

export const generateSpeech = async (text: string): Promise<string> => {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY! });
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                    },
                },
            },
        });
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
            throw new Error("No audio data received from API.");
        }
        return base64Audio;
    } catch (error) {
        console.error("Error generating speech:", error);
        throw new Error("Failed to generate speech from text.");
    }
};