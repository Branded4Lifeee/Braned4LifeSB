import './tv.css';
import { mount } from 'svelte';
import Tv from './Tv.svelte';

export default mount(Tv, { target: document.getElementById('tv')! });
