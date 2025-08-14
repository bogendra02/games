import React, { useEffect, useMemo, useRef, useState } from "react";

// Single-file React Minesweeper
// - Left click: reveal
// - Right click / long-press: flag
// - Face button resets
// - Difficulty: Easy / Medium / Hard / Custom
// - First click is always safe

export default function MinesweeperApp() {
  // --- Config ---
  const DIFFICULTIES = [
    { key: "easy", label: "Easy (9×9, 10 mines)", rows: 9, cols: 9, mines: 10 },
    { key: "medium", label: "Medium (16×16, 40 mines)", rows: 16, cols: 16, mines: 40 },
    { key: "hard", label: "Hard (16×30, 99 mines)", rows: 16, cols: 30, mines: 99 },
    { key: "custom", label: "Custom", rows: 12, cols: 12, mines: 20 },
  ];

  // --- State ---
  const [difficulty, setDifficulty] = useState(DIFFICULTIES[0]);
  const [rows, setRows] = useState(difficulty.rows);
  const [cols, setCols] = useState(difficulty.cols);
  const [mines, setMines] = useState(difficulty.mines);

  const [grid, setGrid] = useState(createEmptyGrid(rows, cols));
  const [isAlive, setIsAlive] = useState(true);
  const [hasWon, setHasWon] = useState(false);
  const [firstClickDone, setFirstClickDone] = useState(false);
  const [flags, setFlags] = useState(0);
  const [startTime, setStartTime] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const timerRef = useRef(null);

  // Reset game when difficulty or custom dims change
  useEffect(() => {
    newGame(difficulty, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [difficulty]);

  useEffect(() => {
    if (difficulty.key === "custom") {
      newGame({ ...difficulty, rows, cols, mines }, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, cols, mines]);

  // Timer
  useEffect(() => {
    if (startTime && isAlive && !hasWon) {
      timerRef.current = setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 200);
    }
    return () => clearInterval(timerRef.current);
  }, [startTime, isAlive, hasWon]);

  // Win check when grid changes
  useEffect(() => {
    if (!firstClickDone) return;
    if (!isAlive) return;
    const totalCells = rows * cols;
    const revealed = grid.flat().filter((c) => c.isRevealed).length;
    if (revealed === totalCells - mines) {
      setHasWon(true);
      setIsAlive(false);
      clearInterval(timerRef.current);
      revealAllMines(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grid]);

  function newGame(diff = difficulty, fromEffect = false) {
    const d = diff.key === "custom" ? { ...diff, rows, cols, mines } : diff;
    setRows(d.rows);
    setCols(d.cols);
    setMines(limitMines(d.rows, d.cols, d.mines));
    setGrid(createEmptyGrid(d.rows, d.cols));
    setIsAlive(true);
    setHasWon(false);
    setFirstClickDone(false);
    setFlags(0);
    setStartTime(null);
    setElapsed(0);
    if (!fromEffect) setDifficulty(d);
  }

  function handleCellLeftClick(r, c) {
    if (!isAlive || hasWon) return;
    const cell = grid[r][c];
    if (cell.isRevealed || cell.isFlagged) return;

    let currentGrid = grid;
    if (!firstClickDone) {
      // Generate mines ensuring first click is safe
      currentGrid = generateGrid(rows, cols, mines, { safeR: r, safeC: c });
      setGrid(currentGrid);
      setFirstClickDone(true);
      setStartTime(Date.now());
    }

    const target = currentGrid[r][c];
    if (target.isMine) {
      // Boom
      setIsAlive(false);
      revealAllMines(true, { boomR: r, boomC: c });
      clearInterval(timerRef.current);
      return;
    }

    // Reveal logic (flood fill when 0)
    const next = currentGrid.map((row) => row.map((cell) => ({ ...cell })));
    floodReveal(next, r, c);
    setGrid(next);
  }

  function handleCellRightClick(e, r, c) {
    e.preventDefault();
    if (!isAlive || hasWon) return;
    const cell = grid[r][c];
    if (cell.isRevealed) return;

    const next = grid.map((row) => row.map((cell) => ({ ...cell })));
    next[r][c].isFlagged = !next[r][c].isFlagged;
    setGrid(next);
    setFlags((f) => (next[r][c].isFlagged ? f + 1 : f - 1));
  }

  function revealAllMines(lose, opts = {}) {
    setGrid((g) =>
      g.map((row, ri) =>
        row.map((cell, ci) => {
          if (cell.isMine) {
            return {
              ...cell,
              isRevealed: true,
              exploded: lose && ri === opts.boomR && ci === opts.boomC,
            };
          }
          return cell;
        })
      )
    );
  }

  // --- Derived UI state ---
  const minesLeft = Math.max(0, mines - flags);
  const face = !isAlive && hasWon ? "😎" : !isAlive && !hasWon ? "😵" : hasWon ? "😎" : "🙂";

  // --- Render ---
  return (
    <div className="min-h-screen w-full bg-slate-100 text-slate-800 flex items-center justify-center p-4">
      <div className="w-full max-w-6xl">
        <Header />
        <div className="grid gap-4 md:grid-cols-[280px_1fr]">
          <aside className="bg-white rounded-2xl shadow-sm p-4 md:p-6 sticky top-4 h-fit">
            <h2 className="text-lg font-semibold mb-3">Settings</h2>
            <div className="space-y-3">
              <label className="block text-sm font-medium">Difficulty</label>
              <select
                className="w-full rounded-xl border px-3 py-2 outline-none focus:ring-2 focus:ring-slate-300"
                value={difficulty.key}
                onChange={(e) => {
                  const d = DIFFICULTIES.find((x) => x.key === e.target.value) || DIFFICLICULTIES[0];
                  setDifficulty(d);
                  if (d.key !== "custom") {
                    setRows(d.rows);
                    setCols(d.cols);
                    setMines(d.mines);
                  }
                }}
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d.key} value={d.key}>
                    {d.label}
                  </option>
                ))}
              </select>

              {difficulty.key === "custom" && (
                <div className="grid grid-cols-3 gap-3">
                  <NumberField label="Rows" value={rows} setValue={(v) => setRows(clamp(v, 5, 30))} />
                  <NumberField label="Cols" value={cols} setValue={(v) => setCols(clamp(v, 5, 40))} />
                  <NumberField
                    label="Mines"
                    value={mines}
                    setValue={(v) => setMines(limitMines(rows, cols, v))}
                  />
                </div>
              )}

              <button
                className="w-full mt-2 rounded-2xl bg-slate-900 text-white py-2.5 font-semibold shadow hover:shadow-md active:scale-[.99]"
                onClick={() => newGame()}
              >
                New Game
              </button>
            </div>
          </aside>

          <main className="bg-white rounded-2xl shadow-sm p-4 md:p-6 overflow-auto">
            <TopBar
              minesLeft={minesLeft}
              elapsed={elapsed}
              face={face}
              onReset={() => newGame()}
            />
            <Board
              grid={grid}
              rows={rows}
              cols={cols}
              onLeftClick={handleCellLeftClick}
              onRightClick={handleCellRightClick}
            />
            <ResultBar isAlive={isAlive} hasWon={hasWon} />
          </main>
        </div>
      </div>
    </div>
  );
}

function Header() {
  return (
    <div className="mb-4">
      <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Minesweeper</h1>
      <p className="text-sm text-slate-600 mt-1">Left click to reveal • Right click (or long-press) to flag.</p>
    </div>
  );
}

function TopBar({ minesLeft, elapsed, face, onReset }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50 border p-3 md:p-4 mb-4 select-none">
      <Counter label="Mines" value={minesLeft} />
      <button
        onClick={onReset}
        className="text-2xl md:text-3xl leading-none px-4 py-2 rounded-xl bg-white border shadow-sm hover:shadow"
        aria-label="Reset"
      >
        {face}
      </button>
      <Counter label="Time" value={elapsed} />
    </div>
  );
}

function Counter({ label, value }) {
  const padded = String(value).padStart(3, "0");
  return (
    <div className="text-center">
      <div className="font-mono text-xl md:text-2xl bg-black text-red-500 rounded px-3 py-1.5 shadow-inner min-w-[72px]">
        {padded}
      </div>
      <div className="text-xs mt-1 text-slate-500">{label}</div>
    </div>
  );
}

function ResultBar({ isAlive, hasWon }) {
  if (isAlive && !hasWon) return null;
  return (
    <div
      className={`mt-4 rounded-xl border p-3 text-center font-semibold ${
        hasWon ? "bg-green-50 text-green-700 border-green-200" : "bg-red-50 text-red-700 border-red-200"
      }`}
    >
      {hasWon ? "You win! 🎉" : "Boom! You lost. Try again."}
    </div>
  );
}

function NumberField({ label, value, setValue }) {
  return (
    <label className="text-sm">
      <span className="block mb-1 text-slate-600">{label}</span>
      <input
        type="number"
        className="w-full rounded-xl border px-3 py-2 outline-none focus:ring-2 focus:ring-slate-300"
        value={value}
        onChange={(e) => setValue(Number(e.target.value) || 0)}
        min={0}
      />
    </label>
  );
}

function Board({ grid, rows, cols, onLeftClick, onRightClick }) {
  // Prevent system context menu for the board area (enables right-click flagging)
  function preventContext(e) {
    e.preventDefault();
  }

  return (
    <div onContextMenu={preventContext} className="inline-block">
      <div
        className="grid border-2 border-slate-300 rounded-md overflow-hidden"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
      >
        {grid.map((row, r) =>
          row.map((cell, c) => (
            <Cell
              key={`${r}-${c}`}
              cell={cell}
              onLeft={() => onLeftClick(r, c)}
              onRight={(e) => onRightClick(e, r, c)}
            />
          ))
        )}
      </div>
    </div>
  );
}

function Cell({ cell, onLeft, onRight }) {
  const { isRevealed, isFlagged, isMine, adjacent, exploded } = cell;

  const base =
    "w-8 h-8 md:w-9 md:h-9 flex items-center justify-center select-none text-sm md:text-base";

  if (isRevealed) {
    if (isMine) {
      return (
        <div className={`bg-red-200 ${base} border border-slate-300`}>{exploded ? "💥" : "💣"}</div>
      );
    }
    return (
      <div className={`bg-slate-100 ${base} border border-slate-300 font-bold ${adjacentClass(adjacent)}`}>
        {adjacent > 0 ? adjacent : ""}
      </div>
    );
  }

  return (
    <button
      className={`bg-slate-200 hover:bg-slate-300 active:scale-[.98] ${base} border border-slate-300`}
      onClick={onLeft}
      onContextMenu={onRight}
      onPointerDown={(e) => {
        // Long-press to flag on touch
        if (e.pointerType === "touch") {
          const target = e.currentTarget;
          target.dataset.longPressTimeout = setTimeout(() => {
            const fakeEvent = { preventDefault: () => {} };
            onRight(fakeEvent);
          }, 450);
        }
      }}
      onPointerUp={(e) => {
        if (e.pointerType === "touch") {
          const t = e.currentTarget;
          if (t.dataset.longPressTimeout) {
            clearTimeout(Number(t.dataset.longPressTimeout));
            t.dataset.longPressTimeout = "";
          }
        }
      }}
    >
      {isFlagged ? "🚩" : ""}
    </button>
  );
}

// --- Helpers ---
function createEmptyGrid(rows, cols) {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ({
      r,
      c,
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacent: 0,
      exploded: false,
    }))
  );
}

function generateGrid(rows, cols, mines, { safeR, safeC }) {
  const grid = createEmptyGrid(rows, cols);
  // Reserve safe cell and neighbors
  const reserved = new Set([key(safeR, safeC), ...neighbors(rows, cols, safeR, safeC).map(([rr, cc]) => key(rr, cc))]);

  // Place mines
  const totalCells = rows * cols;
  let available = [];
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const k = key(i, j);
      if (!reserved.has(k)) available.push(k);
    }
  }
  shuffle(available);
  const m = Math.min(mines, available.length - 1);
  for (let i = 0; i < m; i++) {
    const [r, c] = parseKey(available[i]);
    grid[r][c].isMine = true;
  }

  // Compute adjacency
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c].isMine) continue;
      let count = 0;
      for (const [rr, cc] of neighbors(rows, cols, r, c)) {
        if (grid[rr][cc].isMine) count++;
      }
      grid[r][c].adjacent = count;
    }
  }

  return grid;
}

function floodReveal(grid, r, c) {
  const rows = grid.length;
  const cols = grid[0].length;
  const stack = [[r, c]];
  const seen = new Set();

  while (stack.length) {
    const [rr, cc] = stack.pop();
    const k = key(rr, cc);
    if (seen.has(k)) continue;
    seen.add(k);

    const cell = grid[rr][cc];
    if (cell.isRevealed || cell.isFlagged) continue;
    cell.isRevealed = true;

    if (!cell.isMine && cell.adjacent === 0) {
      for (const [nr, nc] of neighbors(rows, cols, rr, cc)) {
        stack.push([nr, nc]);
      }
    }
  }
}

function neighbors(rows, cols, r, c) {
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) out.push([rr, cc]);
    }
  }
  return out;
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

function key(r, c) {
  return `${r},${c}`;
}
function parseKey(k) {
  return k.split(",").map((x) => Number(x));
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function limitMines(rows, cols, mines) {
  const max = Math.max(1, rows * cols - 9); // leave room for safe zone
  return clamp(mines, 1, max);
}

function adjacentClass(n) {
  // Classic Minesweeper number colors
  switch (n) {
    case 1:
      return "text-blue-600";
    case 2:
      return "text-green-600";
    case 3:
      return "text-red-600";
    case 4:
      return "text-indigo-700";
    case 5:
      return "text-rose-700";
    case 6:
      return "text-teal-600";
    case 7:
      return "text-slate-800";
    case 8:
      return "text-slate-500";
    default:
      return "";
  }
}
