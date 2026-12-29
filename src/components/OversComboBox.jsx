import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";

const ALL_OVERS = Array.from({ length: 100 }, (_, i) => i + 1);
const QUICK_PRESETS = [5, 6, 8, 10, 12, 15, 20, 50];

export function OversComboBox({ value, onChange, id }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(String(value ?? 6));
  const wrapRef = useRef(null);

  useEffect(() => {
    setDraft(String(value ?? 6));
  }, [value]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("touchstart", onDocClick);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("touchstart", onDocClick);
    };
  }, [open]);

  function handleInputChange(e) {
    const raw = e.target.value.replace(/[^\d]/g, "");
    setDraft(raw);
    if (raw === "") return;
    const num = Number(raw);
    if (Number.isInteger(num) && num >= 1 && num <= 100) {
      onChange(num);
    } else if (num > 100) {
      setDraft("100");
      onChange(100);
    }
  }

  function handleBlur() {
    const num = Number(draft);
    if (!Number.isInteger(num) || num < 1) {
      setDraft(String(value || 6));
    } else if (num > 100) {
      setDraft("100");
      onChange(100);
    } else {
      setDraft(String(num));
      onChange(num);
    }
  }

  function pick(n) {
    setDraft(String(n));
    onChange(n);
    setOpen(false);
  }

  return (
    <div className="combo-wrap" ref={wrapRef}>
      <div className="combo-input-box">
        <input
          id={id}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          className="combo-input"
          value={draft}
          onChange={handleInputChange}
          onBlur={handleBlur}
          onFocus={() => setOpen(true)}
          placeholder="1–100"
          aria-label="Overs limit (1 to 100)"
        />
        <button
          type="button"
          className="combo-toggle"
          onClick={() => setOpen((o) => !o)}
          aria-label="Toggle overs dropdown"
        >
          <ChevronDown size={15} className={open ? "combo-chev-open" : ""} />
        </button>
      </div>

      {open && (
        <div className="combo-menu">
          <div className="combo-presets">
            {QUICK_PRESETS.map((n) => (
              <button
                key={n}
                type="button"
                className={`combo-preset-chip ${value === n ? "active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(n);
                }}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="combo-list">
            {ALL_OVERS.map((n) => (
              <button
                key={n}
                type="button"
                className={`combo-item ${value === n ? "active" : ""}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(n);
                }}
              >
                {n} {n === 1 ? "over" : "overs"}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
