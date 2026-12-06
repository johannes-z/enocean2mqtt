import { createRoot } from 'react-dom/client';
import styles from './styles.css';
import { App } from './app/App';

void styles;

const root = document.getElementById('root');
if (!root) throw new Error('React root element is missing');

createRoot(root).render(<App />);
