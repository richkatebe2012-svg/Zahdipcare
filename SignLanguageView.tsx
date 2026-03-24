import React, { useState } from 'react';
import {
  Hand, Play, CheckCircle2, Lock, BookOpen, Trophy,
  ChevronRight, Star, Clock, RotateCcw
} from 'lucide-react';

const SIGN_LANG_IMG = 'https://d64gsuwffb70l.cloudfront.net/69c24ef0bb5c4f6f2ff0213d_1774342117174_887249ae.jpg';

interface Lesson {
  id: number;
  title: string;
  description: string;
  duration: string;
  category: string;
  completed: boolean;
  locked: boolean;
}

const initialLessons: Lesson[] = [
  { id: 1, title: 'Introduction to Sign Language', description: 'Learn the basics of Zambian Sign Language and its importance', duration: '10 min', category: 'Basics', completed: false, locked: false },
  { id: 2, title: 'The Alphabet (A-M)', description: 'Learn to sign letters A through M', duration: '15 min', category: 'Basics', completed: false, locked: false },
  { id: 3, title: 'The Alphabet (N-Z)', description: 'Learn to sign letters N through Z', duration: '15 min', category: 'Basics', completed: false, locked: false },
  { id: 4, title: 'Numbers 1-20', description: 'Learn to sign numbers from 1 to 20', duration: '12 min', category: 'Basics', completed: false, locked: false },
  { id: 5, title: 'Common Greetings', description: 'Hello, goodbye, thank you, please, and more', duration: '10 min', category: 'Communication', completed: false, locked: false },
  { id: 6, title: 'Family Members', description: 'Signs for mother, father, brother, sister, etc.', duration: '12 min', category: 'Vocabulary', completed: false, locked: false },
  { id: 7, title: 'Colors & Descriptions', description: 'Learn signs for colors and descriptive words', duration: '10 min', category: 'Vocabulary', completed: false, locked: false },
  { id: 8, title: 'Medical Terms', description: 'Essential medical and health-related signs', duration: '20 min', category: 'Medical', completed: false, locked: false },
  { id: 9, title: 'Hearing & Ear Care', description: 'Signs specific to hearing health and ear care', duration: '15 min', category: 'Medical', completed: false, locked: false },
  { id: 10, title: 'Emergency Signs', description: 'Critical signs for emergency situations', duration: '10 min', category: 'Medical', completed: false, locked: false },
  { id: 11, title: 'Daily Activities', description: 'Signs for everyday activities and routines', duration: '15 min', category: 'Communication', completed: false, locked: false },
  { id: 12, title: 'Emotions & Feelings', description: 'Express emotions through sign language', duration: '12 min', category: 'Communication', completed: false, locked: false },
  { id: 13, title: 'Questions & Answers', description: 'How to ask and answer questions in sign', duration: '15 min', category: 'Grammar', completed: false, locked: false },
  { id: 14, title: 'Sentence Structure', description: 'Building complete sentences in sign language', duration: '20 min', category: 'Grammar', completed: false, locked: false },
  { id: 15, title: 'Conversation Practice', description: 'Practice real conversations with common scenarios', duration: '25 min', category: 'Advanced', completed: false, locked: false },
];

const SignLanguageView: React.FC = () => {
  const [lessons, setLessons] = useState<Lesson[]>(initialLessons);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [filterCategory, setFilterCategory] = useState('all');

  const completedCount = lessons.filter(l => l.completed).length;
  const progressPercent = Math.round((completedCount / lessons.length) * 100);

  const categories = ['all', ...Array.from(new Set(lessons.map(l => l.category)))];

  const filteredLessons = filterCategory === 'all'
    ? lessons
    : lessons.filter(l => l.category === filterCategory);

  const handleComplete = (id: number) => {
    setLessons(prev => prev.map(l => l.id === id ? { ...l, completed: true } : l));
    setActiveLesson(null);
  };

  const handleReset = () => {
    setLessons(initialLessons);
  };

  const categoryColors: Record<string, string> = {
    Basics: 'bg-blue-100 text-blue-700',
    Communication: 'bg-purple-100 text-purple-700',
    Vocabulary: 'bg-teal-100 text-teal-700',
    Medical: 'bg-red-100 text-red-700',
    Grammar: 'bg-amber-100 text-amber-700',
    Advanced: 'bg-emerald-100 text-emerald-700',
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Sign Language Training</h2>
          <p className="text-slate-500 text-sm">Learn Zambian Sign Language at your own pace</p>
        </div>
        <button onClick={handleReset}
          className="flex items-center gap-2 text-slate-500 hover:text-slate-700 px-4 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 transition-colors text-sm font-medium">
          <RotateCcw className="w-4 h-4" /> Reset Progress
        </button>
      </div>

      {/* Hero Banner */}
      <div className="relative rounded-2xl overflow-hidden h-48 md:h-56">
        <img src={SIGN_LANG_IMG} alt="Sign Language" className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-purple-900/80 to-teal-900/60" />
        <div className="absolute inset-0 flex items-center p-8">
          <div className="text-white">
            <h3 className="text-2xl md:text-3xl font-bold">Zambian Sign Language</h3>
            <p className="text-purple-200 mt-1">15 interactive lessons covering basics to advanced</p>
            <div className="flex items-center gap-4 mt-4">
              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-4 py-2">
                <p className="text-2xl font-bold">{completedCount}/{lessons.length}</p>
                <p className="text-xs opacity-80">Completed</p>
              </div>
              <div className="bg-white/20 backdrop-blur-sm rounded-lg px-4 py-2">
                <p className="text-2xl font-bold">{progressPercent}%</p>
                <p className="text-xs opacity-80">Progress</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-slate-700">Overall Progress</span>
          <span className="text-sm font-bold text-teal-600">{progressPercent}%</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-3">
          <div
            className="bg-gradient-to-r from-teal-500 to-emerald-500 h-3 rounded-full transition-all duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {progressPercent === 100 && (
          <div className="mt-3 flex items-center gap-2 text-amber-600">
            <Trophy className="w-5 h-5" />
            <span className="text-sm font-semibold">Congratulations! You've completed all lessons!</span>
          </div>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilterCategory(cat)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${
              filterCategory === cat
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {cat === 'all' ? 'All Lessons' : cat}
          </button>
        ))}
      </div>

      {/* Active Lesson */}
      {activeLesson && (
        <div className="bg-white rounded-2xl border-2 border-teal-200 p-6 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <div>
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${categoryColors[activeLesson.category] || 'bg-slate-100 text-slate-600'}`}>
                {activeLesson.category}
              </span>
              <h3 className="text-xl font-bold text-slate-900 mt-2">{activeLesson.title}</h3>
              <p className="text-slate-500 mt-1">{activeLesson.description}</p>
            </div>
          </div>
          <div className="bg-slate-50 rounded-xl p-8 text-center mb-4">
            <Hand className="w-20 h-20 text-teal-500 mx-auto mb-4 animate-bounce" />
            <p className="text-slate-600">Interactive lesson content would appear here with animated sign demonstrations</p>
            <p className="text-sm text-slate-400 mt-2">Duration: {activeLesson.duration}</p>
          </div>
          <div className="flex gap-3">
            <button onClick={() => handleComplete(activeLesson.id)}
              className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-5 py-2.5 rounded-xl font-medium transition-colors">
              <CheckCircle2 className="w-4 h-4" /> Mark as Complete
            </button>
            <button onClick={() => setActiveLesson(null)}
              className="px-5 py-2.5 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 font-medium transition-colors">
              Close
            </button>
          </div>
        </div>
      )}

      {/* Lessons Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredLessons.map((lesson) => (
          <div
            key={lesson.id}
            onClick={() => !lesson.locked && setActiveLesson(lesson)}
            className={`bg-white rounded-2xl border p-5 transition-all ${
              lesson.completed
                ? 'border-green-200 bg-green-50/30'
                : lesson.locked
                ? 'border-slate-200 opacity-60'
                : 'border-slate-200 hover:border-teal-200 hover:shadow-md cursor-pointer'
            }`}
          >
            <div className="flex items-start justify-between mb-3">
              <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${categoryColors[lesson.category] || 'bg-slate-100 text-slate-600'}`}>
                {lesson.category}
              </span>
              {lesson.completed ? (
                <CheckCircle2 className="w-5 h-5 text-green-500" />
              ) : lesson.locked ? (
                <Lock className="w-5 h-5 text-slate-400" />
              ) : (
                <Play className="w-5 h-5 text-teal-500" />
              )}
            </div>
            <h4 className="font-semibold text-slate-900 mb-1">{lesson.title}</h4>
            <p className="text-xs text-slate-500 mb-3 line-clamp-2">{lesson.description}</p>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Clock className="w-3 h-3" />
              {lesson.duration}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SignLanguageView;
