"use client";

import Image from "next/image";
import { useEffect } from "react";

type StartScreenProps = { onStart: () => void };

export function StartScreen({ onStart }: StartScreenProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onStart();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onStart]);

  return (
    <main className="relative grid min-h-dvh min-w-5xl grid-cols-[minmax(500px,1fr)_minmax(360px,0.82fr)] overflow-hidden bg-[#102721] text-[#eee9dc]">
      <section className="relative z-10 flex min-h-dvh flex-col justify-center px-[clamp(48px,8vw,128px)] py-10">
        <p className="text-[10px] font-bold tracking-[.28em] text-[#d0b773]">
          ZR / TCG <span className="mx-2 text-[#71847a]">·</span> PLAYTEST STUDIO
        </p>
        <h1 className="mt-8 font-serif text-8xl leading-[.9]">
          THE<br />
          <span className="text-[#d6bd77]">DUELING</span><br />
          ARCHIVE
        </h1>
        <div className="mt-8 h-px w-72 bg-[linear-gradient(90deg,#d6bd77,#d6bd7700)]" />
        <p className="mt-5 text-[10px] font-bold tracking-[.2em] text-[#9daa9a]">
          A TURN-BASED CARD BATTLE
        </p>
        <button
          type="button"
          autoFocus
          onClick={onStart}
          className="group mt-12 flex w-80 items-center gap-4 border border-[#d6bd77] bg-[#d6bd77] px-5 py-4 text-left text-[#172a24] transition hover:bg-[#e8d69e] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f1dfaa]"
        >
          <span className="grid size-9 place-items-center border border-[#172a2455] text-lg">↗</span>
          <span className="flex-1">
            <b className="block text-xs tracking-[.15em]">ENTER THE GAME</b>
            <small className="mt-1 block text-[9px] tracking-wider text-[#425346]">PRESS ENTER TO CONTINUE</small>
          </span>
          <span className="text-xl transition-transform group-hover:translate-x-1">›</span>
        </button>
        <p className="absolute bottom-8 left-[clamp(48px,8vw,128px)] text-[8px] font-bold tracking-[.18em] text-[#71847a]">
          LOCAL PLAYTEST <span className="mx-2 text-[#43574d]">/</span> BUILD 01
        </p>
      </section>
      <aside className="relative min-h-dvh overflow-hidden bg-[#c4c5c3]" aria-label="Savant character artwork">
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#10272118,transparent_22%),linear-gradient(0deg,#10272155,transparent_42%)]" />
        <Image
          src="/images/classes/Savant.png"
          alt="Savant, the Star Reader"
          fill
          priority
          sizes="45vw"
          className="object-contain object-center"
        />
        <span className="absolute right-7 top-7 border border-[#202a2730] px-3 py-2 text-[8px] font-bold tracking-[.16em] text-[#202a27]">
          CLASS ARCHIVE / 05
        </span>
        <div className="absolute bottom-10 left-8 border-l-2 border-[#b3904e] pl-4 text-[#202a27]">
          <p className="text-[9px] font-bold tracking-[.2em]">FIRST ENTRY</p>
          <p className="mt-1 font-serif text-2xl">Savant</p>
          <p className="mt-1 text-[10px]">The Star Reader</p>
        </div>
      </aside>
    </main>
  );
}
