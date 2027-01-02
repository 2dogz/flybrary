"use client";

import { useEffect, useState } from "react";
import { ImageIcon } from "lucide-react";
import type { Pattern } from "./patterns";
import { patternMedia, safeHttp } from "./pattern-media";

export type TyingTask = { patternId: string; done: boolean };
const storageKey = "flybrary.tying-list.v1";

export function useTyingList() {
  const [tasks, setTasks] = useState<TyingTask[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
      if (Array.isArray(saved)) {
        setTasks(saved.filter((row): row is TyingTask => row &&
          typeof row.patternId === "string" && typeof row.done === "boolean"));
      }
    } catch {
      setStorageError(true);
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(tasks));
    } catch {
      setStorageError(true);
    }
  }, [loaded, tasks]);

  return { tasks, setTasks, loaded, storageError };
}

function PatternThumbnail({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return <span className="tying-task-thumbnail" aria-hidden="true">
    {src && !failed
      ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      : <ImageIcon size={18} />}
  </span>;
}

export function TyingList({ tasks, patterns, openRecipe, onToggle, onRemove, storageError, hookStatus }: {
  tasks: TyingTask[];
  patterns: Pattern[];
  openRecipe: (id: string) => void;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  storageError: boolean;
  hookStatus?: (pattern: Pattern) => string | undefined;
}) {
  const names = new Map(patterns.map(pattern => [pattern.id, pattern]));
  const remaining = tasks.filter(task => !task.done).length;

  return <section className="tying-list" aria-label="Tying tasks">
    {storageError && <p role="alert">This browser could not save your tying list.</p>}
    {tasks.length ? <>
      <p role="status">{remaining} to tie · {tasks.length - remaining} done</p>
      <ul>
        {[...tasks].sort((a, b) => Number(a.done) - Number(b.done)).map(task => {
          const pattern = names.get(task.patternId);
          const name = pattern?.name ?? "Unavailable pattern";
          const status = pattern && hookStatus?.(pattern);
          const photo = pattern ? safeHttp(patternMedia(pattern).image) : "";
          return <li key={task.patternId} className={task.done ? "tying-task-done" : undefined}>
            <input type="checkbox" checked={task.done} aria-label={`Mark ${name} ${task.done ? "to tie" : "done"}`}
              onChange={() => onToggle(task.patternId)} />
            <button type="button" className="tying-task-name" disabled={!pattern}
              onClick={() => openRecipe(task.patternId)}><PatternThumbnail key={photo} src={photo} /><span><span>{name}</span>{status && <small className="tying-hook-status">{status}</small>}</span></button>
            <button type="button" className="secondary" aria-label={`Remove ${name} from tying list`}
              onClick={() => onRemove(task.patternId)}>Remove</button>
          </li>;
        })}
      </ul>
    </> : <p>Open a pattern and choose <strong>Add to tying list</strong> to get started.</p>}
    <p className="tying-list-note">Saved on this device.</p>
  </section>;
}
