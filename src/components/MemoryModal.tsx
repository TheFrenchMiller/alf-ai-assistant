import { useState } from "react";

export type MemoryTab = "identite" | "directives" | "ecosysteme" | "journal";
export type MemoryCategory = "journal" | "directives" | "ecosysteme" | "jalons";

interface MemoryModalProps {
  memoryContent: string;
  onChangeMemory: (value: string) => void;
  quickMemoryCat: MemoryCategory;
  onChangeQuickCat: (cat: MemoryCategory) => void;
  quickMemoryNote: string;
  onChangeQuickNote: (note: string) => void;
  onQuickAppend: (e: React.FormEvent) => void;
  onSave: () => void;
  onClose: () => void;
  saving: boolean;
  feedback: string;
  serverStatus: Array<{ id: string; connected: boolean; toolCount: number; group?: string }>;
}

const TAB_DEFS: Array<{ id: MemoryTab; label: string; cat: MemoryCategory; hint: string }> = [
  { id: "identite", label: "Identité & Voix", cat: "journal", hint: "Profil, personnalité et préférences de voix locale." },
  { id: "directives", label: "Directives & Règles", cat: "directives", hint: "Tons, consignes métier et clichés interdits." },
  { id: "ecosysteme", label: "Écosystème", cat: "ecosysteme", hint: "Serveurs MCP, packs Pro, skills et sites connectés." },
  { id: "journal", label: "Journal & Jalons", cat: "journal", hint: "Historique daté des sessions et notes retenues." },
];

function extractSections(markdown: string, tab: MemoryTab): string {
  const lines = markdown.split(/\r?\n/);
  const headings: Array<{ idx: number; text: string }> = [];
  for (let i = 0; i < lines.length; i++) {
    if (/^##\s+/.test(lines[i])) {
      headings.push({ idx: i, text: lines[i] });
    }
  }
  if (headings.length === 0) return markdown;

  const matchesTab = (h: string): boolean => {
    const low = h.toLowerCase();
    if (tab === "identite") return low.includes("1.") || low.includes("identit") || low.includes("profil");
    if (tab === "ecosysteme") return low.includes("2.") || low.includes("écosyst") || low.includes("ecosyst");
    if (tab === "directives") return low.includes("3.") || low.includes("directive") || low.includes("règle");
    return low.includes("4.") || low.includes("5.") || low.includes("jalon") || low.includes("journal");
  };

  const parts: string[] = [];
  for (let i = 0; i < headings.length; i++) {
    if (!matchesTab(headings[i].text)) continue;
    const start = headings[i].idx;
    const end = i + 1 < headings.length ? headings[i + 1].idx : lines.length;
    parts.push(lines.slice(start, end).join("\n").trim());
  }
  return parts.length > 0 ? parts.join("\n\n") : markdown;
}

export default function MemoryModal({
  memoryContent,
  onChangeMemory,
  quickMemoryCat,
  onChangeQuickCat,
  quickMemoryNote,
  onChangeQuickNote,
  onQuickAppend,
  onSave,
  onClose,
  saving,
  feedback,
  serverStatus,
}: MemoryModalProps) {
  const [activeTab, setActiveTab] = useState<MemoryTab>("identite");
  const [rawMode, setRawMode] = useState(false);

  const activeDef = TAB_DEFS.find((t) => t.id === activeTab) || TAB_DEFS[0];
  const filteredText = extractSections(memoryContent, activeTab);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col p-6 rounded-lg bg-alf-panel border border-alf-border shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-alf-border">
          <div>
            <h3 className="text-base font-semibold text-alf-text">
              Mémoire Persistante d'Alf (4 onglets)
            </h3>
            <p className="text-xs text-alf-muted">
              {activeDef.hint}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-alf-muted hover:text-alf-text text-sm px-2 py-1"
          >
            ✕
          </button>
        </div>

        {/* Barre de 4 onglets distincts */}
        <div className="mt-3 flex flex-wrap gap-1 border-b border-alf-border pb-2">
          {TAB_DEFS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  onChangeQuickCat(tab.cat);
                  setRawMode(false);
                }}
                className={`px-3 py-1.5 text-xs rounded-md transition-colors ${
                  active
                    ? "bg-alf-accent text-white font-medium"
                    : "bg-alf-bg border border-alf-border text-alf-muted hover:text-alf-text"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setRawMode((v) => !v)}
            className="ml-auto px-2 py-1 text-[11px] rounded border border-alf-border text-alf-muted hover:text-alf-text"
          >
            {rawMode ? "Vue onglet" : "Éditer Markdown complet"}
          </button>
        </div>

        {/* Ajout rapide daté */}
        <form onSubmit={onQuickAppend} className="mt-3 flex flex-wrap items-center gap-2">
          <select
            value={quickMemoryCat}
            onChange={(e) => onChangeQuickCat(e.target.value as MemoryCategory)}
            aria-label="Rubrique mémoire"
            className="px-2 py-1.5 text-xs rounded bg-alf-bg border border-alf-border text-alf-text"
          >
            <option value="journal">Journal</option>
            <option value="directives">Directive</option>
            <option value="ecosysteme">Écosystème</option>
            <option value="jalons">Jalon</option>
          </select>
          <input
            type="text"
            value={quickMemoryNote}
            onChange={(e) => onChangeQuickNote(e.target.value)}
            placeholder="Ajouter une entrée datée (ou dites à Alf « Retiens que… »)..."
            aria-label="Nouvelle note mémoire"
            className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs rounded bg-alf-bg border border-alf-border text-alf-text focus:outline-none focus:border-alf-accent"
          />
          <button
            type="submit"
            disabled={saving || !quickMemoryNote.trim()}
            className="px-3 py-1.5 text-xs rounded bg-alf-cta text-white font-medium hover:bg-emerald-500 disabled:opacity-50"
          >
            + Mémoriser
          </button>
        </form>

        {/* Résumé live Écosystème dans l'onglet 3 */}
        {activeTab === "ecosysteme" && !rawMode && (
          <div className="mt-3 p-3 rounded bg-alf-bg/70 border border-alf-border space-y-1.5">
            <div className="text-[11px] font-semibold text-alf-text">
              Serveurs MCP actifs ({serverStatus.filter((s) => s.connected).length}/{serverStatus.length})
            </div>
            <div className="flex flex-wrap gap-1.5">
              {serverStatus.map((s) => (
                <span
                  key={s.id}
                  className={`px-2 py-0.5 text-[10px] rounded border font-mono ${
                    s.connected
                      ? "border-alf-success/40 bg-alf-success/10 text-alf-success"
                      : "border-alf-danger/40 bg-alf-danger/10 text-alf-danger"
                  }`}
                >
                  {s.id} ({s.toolCount})
                </span>
              ))}
            </div>
          </div>
        )}

        {rawMode ? (
          <textarea
            value={memoryContent}
            onChange={(e) => onChangeMemory(e.target.value)}
            rows={14}
            className="flex-1 overflow-y-auto my-3 p-4 rounded bg-alf-bg border border-alf-border text-xs text-alf-text font-mono leading-relaxed focus:outline-none focus:border-alf-accent resize-none"
          />
        ) : (
          <div className="flex-1 overflow-y-auto my-3 p-4 rounded bg-alf-bg border border-alf-border text-xs text-alf-text font-mono whitespace-pre-wrap leading-relaxed">
            {filteredText || "Aucune note dans cette section."}
          </div>
        )}

        {feedback && <div className="mb-2 text-xs text-alf-accent">{feedback}</div>}

        <div className="flex justify-end gap-2 pt-2 border-t border-alf-border">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs rounded border border-alf-border text-alf-muted hover:text-alf-text"
          >
            Fermer
          </button>
          {rawMode && (
            <button
              type="button"
              disabled={saving}
              onClick={onSave}
              className="px-4 py-1.5 text-xs rounded bg-alf-accent text-white font-medium hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Enregistrement..." : "Enregistrer"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
