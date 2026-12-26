// Bundled by Vite as its own inline worker, so the build's keepNames helper is defined here too.
// Serializing animate with toString() broke the hero art: the copy called the page bundle's helper ("f is not defined").
import {animate} from './cloud-field.js';
self.onmessage=e=>animate(e.data);
