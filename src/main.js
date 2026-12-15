import {mount} from 'svelte';
import 'image-panel';
import './app.css';
import App from './App.svelte';

export default mount(App, {target: document.getElementById('app')});
