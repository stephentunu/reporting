import { format, parseISO } from "date-fns";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ReportPreview {
  url: string;
  filename: string;
}

interface ReportPreviewDialogProps {
  preview: ReportPreview | null;
  onClose: () => void;
}

export function formatTimestamp(iso: string): string {
  try {
    return format(parseISO(iso), "dd MMM yyyy, HH:mm");
  } catch {
    return iso;
  }
}

export function formatDate(iso: string): string {
  try {
    return format(parseISO(iso), "dd MMM yyyy");
  } catch {
    return iso;
  }
}

export function downloadReport(preview: ReportPreview) {
  const anchor = document.createElement("a");
  anchor.href = preview.url;
  anchor.download = preview.filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function ReportPreviewDialog({ preview, onClose }: ReportPreviewDialogProps) {
  return (
    <Dialog
      open={!!preview}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex h-[85vh] max-w-4xl flex-col">
        <DialogHeader>
          <DialogTitle>Report preview</DialogTitle>
          <DialogDescription>
            Review the generated PDF before printing or downloading. The report is saved in submission history.
          </DialogDescription>
        </DialogHeader>
        {preview && (
          <iframe
            title="Report PDF preview"
            src={preview.url}
            className="min-h-0 w-full flex-1 rounded-md border border-border bg-muted"
          />
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          {preview && (
            <Button onClick={() => downloadReport(preview)}>
              <FileDownIcon />
              Download PDF
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FileDownIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 h-4 w-4">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M12 18v-6" />
      <path d="m9 15 3 3 3-3" />
    </svg>
  );
}
