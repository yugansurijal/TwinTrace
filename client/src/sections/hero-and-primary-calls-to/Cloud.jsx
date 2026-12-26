import {useEffect,useRef} from 'react';
import {animate} from './cloud-field.js';
import CloudWorker from './cloud-field.worker.js?worker&inline';
export default function Cloud(){const ref=useRef(null);useEffect(()=>{const c=ref.current;if(c.transferControlToOffscreen&&typeof Worker!=='undefined'){const worker=new CloudWorker();const offscreen=c.transferControlToOffscreen();worker.postMessage(offscreen,[offscreen]);return()=>worker.terminate()}return animate(c)},[]);return <canvas ref={ref} className="cloud" aria-hidden="true"/>}
