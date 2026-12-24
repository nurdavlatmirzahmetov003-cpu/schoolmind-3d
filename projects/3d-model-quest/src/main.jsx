import React from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.jsx';
import {Store} from './store.jsx';
import './styles.css';
import './chat/chat.css';
import './chat/atelier.css';
class ErrorBoundary extends React.Component{constructor(props){super(props);this.state={error:false};}static getDerivedStateFromError(){return {error:true};}render(){if(this.state.error)return <div className="error-screen"><h1>Зертхананы қайта ашайық</h1><p>Күтпеген қате болды. Сақталған прогрессіңді сақтап, бетті қайта жүкте.</p><button className="btn primary" onClick={()=>location.reload()}>Қайта жүктеу</button></div>;return this.props.children;}}
createRoot(document.getElementById('root')).render(<ErrorBoundary><Store><App/></Store></ErrorBoundary>);
