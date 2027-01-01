import '@fontsource/bagel-fat-one/latin-400.css';
import { render } from 'preact';
import * as F from './shots';
import { CSS } from './set';
const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
const k = (window as any).SHOT as string;
render((F as any)[k](), document.body);
