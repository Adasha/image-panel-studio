import {mount} from 'svelte';
import 'image-panel';
import './app.css';
import App from './App.svelte';
import {Project} from './lib/project.svelte.js';

const project = await Project.open();

export default mount(App, {target: document.getElementById('app'), props: {project}});
