import type { Action, PendingAction } from "../../types";
import DefaultRenderer from "./DefaultRenderer";
import EmailListRenderer from "./EmailListRenderer";
import EmailReadRenderer from "./EmailReadRenderer";
import EmailSendRenderer from "./EmailSendRenderer";
import WordPressDraftRenderer from "./WordPressDraftRenderer";
import WordPressYoastRenderer from "./WordPressYoastRenderer";
import WordPressModifyRenderer from "./WordPressModifyRenderer";
import PrepareArticleRenderer from "./PrepareArticleRenderer";
import ImapDraftRenderer from "./ImapDraftRenderer";
import DashboardReportRenderer from "./DashboardReportRenderer";
import GoogleWorkspaceRenderer from "./GoogleWorkspaceRenderer";

interface ActionDispatcherProps {
  action: Action;
}

interface PendingDispatcherProps {
  pending: PendingAction;
  executed?: Action;
  rejected?: boolean;
  onValidate: (pending: PendingAction) => void | Promise<void>;
  onReject?: (pending: PendingAction) => void | Promise<void>;
}

export function ActionDispatcher({ action }: ActionDispatcherProps) {
  switch (action.toolName) {
    case "lister_emails_non_lus":
      return <EmailListRenderer action={action} />;

    case "lire_email_complet":
    case "extraire_kit_presse_email":
      return <EmailReadRenderer action={action} />;

    case "create_imap_draft":
      return <ImapDraftRenderer action={action} />;

    case "analytics_generate_dashboard":
      return <DashboardReportRenderer action={action} />;

    case "gdrive_upload_file":
    case "gdrive_ensure_folder_path":
    case "gsheets_create_spreadsheet":
    case "gsheets_sync_client_reporting":
    case "gdocs_create_client_report":
    case "gdocs_append_text":
      return <GoogleWorkspaceRenderer action={action} />;

    case "envoyer_email":
      return (
        <EmailSendRenderer
          pending={{
            id: `executed-${action.timestamp}`,
            toolName: action.toolName,
            serverId: action.serverId,
            args: action.args,
            createdAt: action.timestamp,
          }}
          executed={action}
          onValidate={() => {}}
        />
      );

    case "wp_creer_brouillon":
      return (
        <WordPressDraftRenderer
          pending={{
            id: `executed-${action.timestamp}`,
            toolName: action.toolName,
            serverId: action.serverId,
            args: action.args,
            createdAt: action.timestamp,
          }}
          executed={action}
          onValidate={() => {}}
        />
      );

    case "wp_definir_yoast":
      return (
        <WordPressYoastRenderer
          pending={{
            id: `executed-${action.timestamp}`,
            toolName: action.toolName,
            serverId: action.serverId,
            args: action.args,
            createdAt: action.timestamp,
          }}
          executed={action}
          onValidate={() => {}}
        />
      );

    case "wp_modifier_article":
      return (
        <WordPressModifyRenderer
          pending={{
            id: `executed-${action.timestamp}`,
            toolName: action.toolName,
            serverId: action.serverId,
            args: action.args,
            createdAt: action.timestamp,
          }}
          executed={action}
          onValidate={() => {}}
        />
      );

    case "preparer_article_avec_images":
      return (
        <PrepareArticleRenderer
          pending={{
            id: `executed-${action.timestamp}`,
            toolName: action.toolName,
            serverId: action.serverId,
            args: action.args,
            createdAt: action.timestamp,
          }}
          executed={action}
          onValidate={() => {}}
        />
      );

    default:
      return <DefaultRenderer action={action} />;
  }
}

export function PendingActionDispatcher({
  pending,
  executed,
  rejected = false,
  onValidate,
  onReject,
}: PendingDispatcherProps) {
  if (pending.toolName === "envoyer_email") {
    return (
      <EmailSendRenderer
        pending={pending}
        executed={executed}
        rejected={rejected}
        onValidate={onValidate}
        onReject={onReject}
      />
    );
  }

  if (pending.toolName === "wp_creer_brouillon") {
    return (
      <WordPressDraftRenderer
        pending={pending}
        executed={executed}
        onValidate={onValidate}
      />
    );
  }

  if (pending.toolName === "wp_definir_yoast") {
    return (
      <WordPressYoastRenderer
        pending={pending}
        executed={executed}
        onValidate={onValidate}
      />
    );
  }

  if (pending.toolName === "wp_modifier_article") {
    return (
      <WordPressModifyRenderer
        pending={pending}
        executed={executed}
        onValidate={onValidate}
      />
    );
  }

  if (pending.toolName === "preparer_article_avec_images") {
    return (
      <PrepareArticleRenderer
        pending={pending}
        executed={executed}
        onValidate={onValidate}
      />
    );
  }

  if (pending.toolName === "ecrire_fichier") {
    const fichier = (pending.args.fichier as string) || "?";
    const contenu = (pending.args.contenu as string) || "";
    const isDone = !!executed;

    return (
      <div
        className={`p-3 text-xs border rounded-md ${
          rejected
            ? "border-alf-border bg-alf-bg/60 opacity-75"
            : isDone
              ? "border-green-800 bg-green-950/20"
              : "border-amber-700 bg-amber-950/20"
        }`}
      >
        <div
          className={`mb-2 font-medium ${
            rejected
              ? "text-alf-muted"
              : isDone
                ? "text-green-400"
                : "text-amber-400"
          }`}
        >
          {rejected
            ? "Écriture annulée"
            : isDone
              ? "Fichier écrit"
              : "Écriture fichier en attente"}
        </div>
        <div className="mb-2 text-alf-muted break-all">
          Cible : <span className="font-mono text-alf-text">{fichier}</span> (
          {contenu.length} car.)
        </div>
        <pre className="p-2 mb-2 overflow-y-auto font-mono text-[10px] break-words whitespace-pre-wrap rounded max-h-48 text-alf-text/80 bg-alf-panel">
          {contenu.slice(0, 1200)}
          {contenu.length > 1200 ? "\n… (tronqué)" : ""}
        </pre>

        {!isDone && !rejected && (
          <div className="flex gap-1.5">
            <button
              onClick={() => onValidate(pending)}
              className="flex-1 px-3 py-1.5 rounded bg-green-600 text-white text-xs font-medium hover:bg-green-500 transition-colors"
            >
              ✅ Autoriser l'écriture
            </button>
            {onReject && (
              <button
                onClick={() => onReject(pending)}
                className="px-2.5 py-1.5 rounded border border-red-800/60 text-red-300 text-xs hover:bg-red-950/40 transition-colors"
              >
                Annuler
              </button>
            )}
          </div>
        )}

        {isDone && (
          <div className="p-2 font-mono text-[10px] text-green-300 rounded bg-green-950/40">
            {executed.result}
          </div>
        )}
      </div>
    );
  }

  // Fallback pour les futurs pending tools
  const isDone = !!executed;
  return (
    <div
      className={`p-3 text-xs border rounded-md ${
        rejected
          ? "border-alf-border bg-alf-bg/60 opacity-75"
          : isDone
            ? "border-green-800 bg-green-950/20"
            : "border-amber-700 bg-amber-950/20"
      }`}
    >
      <div
        className={`mb-2 font-medium ${
          rejected
            ? "text-alf-muted"
            : isDone
              ? "text-green-400"
              : "text-amber-400"
        }`}
      >
        {rejected
          ? `Action annulée : ${pending.toolName}`
          : isDone
            ? `Action exécutée : ${pending.toolName}`
            : `Action en attente : ${pending.toolName}`}
      </div>
      <pre className="p-2 overflow-y-auto break-words whitespace-pre-wrap rounded max-h-48 text-alf-text/80 bg-alf-panel">
        {JSON.stringify(pending.args, null, 2)}
      </pre>
      {!isDone && !rejected && (
        <div className="flex gap-1.5 mt-2">
          <button
            onClick={() => onValidate(pending)}
            className="flex-1 px-3 py-1.5 rounded bg-green-600 text-white text-xs font-medium hover:bg-green-500 transition-colors"
          >
            ✅ Valider
          </button>
          {onReject && (
            <button
              onClick={() => onReject(pending)}
              className="px-2.5 py-1.5 rounded border border-red-800/60 text-red-300 text-xs hover:bg-red-950/40 transition-colors"
            >
              Annuler
            </button>
          )}
        </div>
      )}
      {isDone && (
        <div className="p-2 mt-2 font-mono text-[10px] text-green-300 rounded bg-green-950/40">
          {executed.result}
        </div>
      )}
    </div>
  );
}

export default ActionDispatcher;
