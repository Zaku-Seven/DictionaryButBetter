// App.jsx
import { useState, useEffect, useRef } from 'react';
import './App.css';

function Blob({ color, size = 300, children }) {
    const [path, setPath] = useState('');
    const animRef = useRef();
    const pointsRef = useRef(
        Array.from({ length: 8 }, (_, i) => ({
            angle: (i / 8) * Math.PI * 2,
            speed: 0.3 + Math.random() * 0.4,
            offset: Math.random() * Math.PI * 2
        }))
    );

    useEffect(() => {
        let time = 0;
        const baseRadius = size * 0.4;
        const animate = () => {
            time += 0.02;
            const center = size / 2;
            const pts = pointsRef.current.map(p => {
                const r = baseRadius + Math.sin(time * p.speed + p.offset) * (size * 0.05);
                return { x: center + Math.cos(p.angle) * r, y: center + Math.sin(p.angle) * r };
            });
            let d = `M ${pts[0].x} ${pts[0].y}`;
            for (let i = 0; i < pts.length; i++) {
                const p0 = pts[i], p1 = pts[(i + 1) % pts.length];
                d += ` Q ${p0.x} ${p0.y} ${(p0.x + p1.x) / 2} ${(p0.y + p1.y) / 2}`;
            }
            setPath(d + ' Z');
            animRef.current = requestAnimationFrame(animate);
        };
        animRef.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animRef.current);
    }, [size]);

    const gradId = `grad-${color}-${size}`;
    const colors = {
        blue: { start: '#74b9ff', end: '#0984e3' },
        red: { start: '#ff7675', end: '#d63031' },
        green: { start: '#55efc4', end: '#00b894' },
        purple: { start: '#a29bfe', end: '#6c5ce7' }
    };

    return (
        <div style={{ position: 'relative', width: size, height: size }}>
            <svg width={size} height={size} style={{ position: 'absolute' }}>
                <defs>
                    <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={colors[color]?.start || '#74b9ff'} />
                        <stop offset="100%" stopColor={colors[color]?.end || '#0984e3'} />
                    </linearGradient>
                </defs>
                <path d={path} fill={`url(#${gradId})`} opacity="0.75" />
            </svg>
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {children}
            </div>
        </div>
    );
}

export default function App() {
    const [input, setInput] = useState('');
    const [result, setResult] = useState(null);
    const [showResult, setShowResult] = useState(false);
    const [hasSearched, setHasSearched] = useState(false);
    const [showInput, setShowInput] = useState(true);
    const [view, setView] = useState('main');
    const [wordHistory, setWordHistory] = useState([]);
    const [isSearching, setIsSearching] = useState(false);

    const findWordFromApi = async (word) => {
        const wordLower = word.toLowerCase().trim();
        if (!wordLower) return null;

        try {
            const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${wordLower}`);
            
            if (!response.ok) {
                if (response.status === 404) {
                    return {
                        word: word.charAt(0).toUpperCase() + word.slice(1),
                        definition: "Word not found in dictionary.",
                        synonyms: [],
                        antonyms: [],
                    };
                }
                throw new Error('API request failed');
            }

            const data = await response.json();
            const firstEntry = data[0];
            
            const allSynonyms = new Set();
            const allAntonyms = new Set();
            let primaryDefinition = 'No definition available.';
            let primaryExample = null;
            let primaryType = 'N/A';
            
            if (firstEntry.meanings && firstEntry.meanings.length > 0) {
                primaryType = firstEntry.meanings[0].partOfSpeech;
                
                firstEntry.meanings.forEach(meaning => {
                    meaning.synonyms?.forEach(s => allSynonyms.add(s));
                    meaning.antonyms?.forEach(a => allAntonyms.add(a));
                });

                const firstMeaningWithDef = firstEntry.meanings.find(m => m.definitions && m.definitions.length > 0);
                if (firstMeaningWithDef) {
                    primaryDefinition = firstMeaningWithDef.definitions[0].definition;
                    primaryExample = firstMeaningWithDef.definitions[0].example || null;
                }
            }
            
            return {
                word: firstEntry.word.charAt(0).toUpperCase() + firstEntry.word.slice(1),
                definition: primaryDefinition,
                synonyms: Array.from(allSynonyms),
                antonyms: Array.from(allAntonyms),
                type: primaryType,
                phonetic: firstEntry.phonetic || null,
                example: primaryExample,
            };

        } catch (error) {
            console.error("Failed to fetch from API:", error);
            return {
                word: word.charAt(0).toUpperCase() + word.slice(1),
                definition: "Error fetching definition. Please check your connection.",
                synonyms: [],
                antonyms: [],
            };
        }
    };

    const executeSearch = async (word) => {
        if (!word) return;

        setShowResult(false);
        setIsSearching(true);
        setView('main');

        if (result && result.word.toLowerCase() !== word.toLowerCase()) {
            setWordHistory(prev => {
                const filtered = prev.filter(w => w.toLowerCase() !== result.word.toLowerCase());
                return [result.word, ...filtered].slice(0, 10);
            });
        }
        
        const searchResult = await findWordFromApi(word);

        // A short delay to allow animations to feel smooth
        setTimeout(() => {
            setResult(searchResult);
            setIsSearching(false);
            setTimeout(() => setShowResult(true), 50);
        }, 300);
    };

    const handleSearch = () => {
        const word = input.toLowerCase().trim();
        if (!word) return;
        
        setHasSearched(true);
        setInput('');
        setShowInput(false);
        executeSearch(word);
    };
    
    const handleWordClick = (word) => {
        executeSearch(word);
    };

    const handleHistoryClick = (word) => {
        executeSearch(word);
    };

    const handleReset = () => {
        setShowResult(false);
        setView('main');
        setTimeout(() => {
            setHasSearched(false);
            setResult(null);
            setShowInput(true);
            // Do not clear word history on reset
        }, 400);
    };

    const getTransform = () => {
        if (view === 'synonyms') return 'translate(40%, 40%)';
        if (view === 'antonyms') return 'translate(-40%, -40%)';
        if (view === 'history') return 'translate(-40%, 40%)';
        if (view === 'about') return 'translate(40%, -40%)';
        return 'translate(0, 0)';
    };

    // Show a loading indicator only on the initial search
    if (isSearching && !result) {
        return (
            <div className="loading">
                <p>Searching...</p>
            </div>
        );
    }

    return (
        <div className="app">
            {/* Back buttons */}
            {view === 'synonyms' && (
                <div onClick={() => setView('main')} className="back-btn back-btn-br">
                    <span>Back</span><span className="arrow">↘</span>
                </div>
            )}
            {view === 'antonyms' && (
                <div onClick={() => setView('main')} className="back-btn back-btn-tl">
                    <span className="arrow">↖</span><span>Back</span>
                </div>
            )}
            {view === 'history' && (
                <div onClick={() => setView('main')} className="back-btn back-btn-bl">
                    <span className="arrow">↙</span><span>Back</span>
                </div>
            )}
            {view === 'about' && (
                <div onClick={() => setView('main')} className="back-btn back-btn-tr">
                    <span>Back</span><span className="arrow">↗</span>
                </div>
            )}

            <div className="canvas" style={{ transform: getTransform() }}>
                {/* History blob - top right */}
                {hasSearched && wordHistory.length > 0 && (
                    <div
                        onClick={() => setView(view === 'history' ? 'main' : 'history')}
                        className={`blob-container blob-tr ${view === 'history' ? 'expanded' : ''}`}
                    >
                        <Blob color="green" size={300}>
                            <div className="blob-content">
                                {view === 'history' ? (
                                    <>
                                        <p className="blob-title">HISTORY</p>
                                        <div className="blob-words">
                                            {wordHistory.map((w, i) => (
                                                <span key={i} onClick={(e) => { e.stopPropagation(); handleHistoryClick(w); }} className="word-pill">{w}</span>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <span className="blob-label">History</span>
                                )}
                            </div>
                        </Blob>
                    </div>
                )}

                {/* Synonyms blob - top left */}
                {hasSearched && result?.synonyms?.length > 0 && (
                    <div
                        onClick={() => setView(view === 'synonyms' ? 'main' : 'synonyms')}
                        className={`blob-container blob-tl ${view === 'synonyms' ? 'expanded' : ''}`}
                    >
                        <Blob color="blue" size={300}>
                            <div className="blob-content">
                                {view === 'synonyms' ? (
                                    <>
                                        <p className="blob-title">SYNONYMS</p>
                                        <div className="blob-words">
                                            {result.synonyms.map((s, i) => (
                                                <span key={i} onClick={(e) => { e.stopPropagation(); handleWordClick(s); }} className="word-pill">{s}</span>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <span className="blob-label">Synonyms</span>
                                )}
                            </div>
                        </Blob>
                    </div>
                )}

                {/* Antonyms blob - bottom right */}
                {hasSearched && result?.antonyms?.length > 0 && (
                    <div
                        onClick={() => setView(view === 'antonyms' ? 'main' : 'antonyms')}
                        className={`blob-container blob-br ${view === 'antonyms' ? 'expanded' : ''}`}
                    >
                        <Blob color="red" size={300}>
                            <div className="blob-content">
                                {view === 'antonyms' ? (
                                    <>
                                        <p className="blob-title">ANTONYMS</p>
                                        <div className="blob-words">
                                            {result.antonyms.map((a, i) => (
                                                <span key={i} onClick={(e) => { e.stopPropagation(); handleWordClick(a); }} className="word-pill">{a}</span>
                                            ))}
                                        </div>
                                    </>
                                ) : (
                                    <span className="blob-label">Antonyms</span>
                                )}
                            </div>
                        </Blob>
                    </div>
                )}

                {/* About blob - bottom left */}
                {hasSearched && (
                    <div
                        onClick={() => setView(view === 'about' ? 'main' : 'about')}
                        className={`blob-container blob-bl ${view === 'about' ? 'expanded' : ''}`}
                    >
                        <Blob color="purple" size={300}>
                            <div className="blob-content">
                                {view === 'about' ? (
                                    <>
                                        <p className="blob-title">ABOUT</p>
                                        <div className="about-text">
                                            <p>Hey! Thanks for checking out my project, I'm a freshman studying CS at the University of Pittsburgh</p>
                                            <p className="thanksgiving">A Thanksgiving Project 🦃</p>
                                            <div className="social-links">
                                                <a href="https://www.linkedin.com/in/jayson-dang-b1a2bb381/" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>LinkedIn</a>
                                                <a href="https://github.com/Zaku-Seven" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>GitHub</a>
                                            </div>
                                            <p className="signature">— Jayson Dang</p>
                                        </div>
                                    </>
                                ) : (
                                    <span className="blob-label">About</span>
                                )}
                            </div>
                        </Blob>
                    </div>
                )}

                {/* Main content */}
                <div className="main-content">
                    {!hasSearched && (
                        <div className="title-section">
                            <h1>DICTIONARY</h1>
                            <p>Discover the beauty of words</p>
                        </div>
                    )}

                    {showInput && (
                        <div className="search-container">
                            <input
                                type="text"
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                placeholder="Enter a word..."
                            />
                            <button onClick={handleSearch}>
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
                                    <circle cx="11" cy="11" r="8" />
                                    <path d="m21 21-4.35-4.35" />
                                </svg>
                            </button>
                        </div>
                    )}

                    {result && view === 'main' && (
                        <div className={`definition ${showResult ? 'visible' : ''}`}>
                            <div className="word-header">
                                <h2>{result.word}</h2>
                                {result.type && <span className="word-type">{result.type}</span>}
                            </div>
                            {result.phonetic && <p className="phonetic">{result.phonetic}</p>}
                            <div className="divider" />
                            <p className="definition-text">{result.definition}</p>
                            {result.example && <p className="example">"{result.example}"</p>}
                            <button onClick={handleReset} className="reset-btn">← Search another word</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}