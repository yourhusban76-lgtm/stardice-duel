"use client";
import {useEffect} from "react";
export default function Page(){useEffect(()=>{if(!document.getElementById("gameScript")){const s=document.createElement("script");s.id="gameScript";s.src="/game.js";document.body.appendChild(s)}},[]);return <main id="game"></main>}
