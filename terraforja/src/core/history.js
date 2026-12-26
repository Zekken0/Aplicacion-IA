// Deshacer / rehacer. Se limita por número de pasos y por memoria.
export class History {
  constructor(maxSteps = 100, maxBytes = 400e6) { Object.assign(this, { maxSteps, maxBytes, undoStack: [], redoStack: [], bytes: 0 }); }
  push(entry) {
    this.redoStack.forEach((e) => (this.bytes -= e.bytes || 0));
    this.redoStack = [];
    this.undoStack.push(entry);
    this.bytes += entry.bytes || 0;
    while (this.undoStack.length > 1 && (this.undoStack.length > this.maxSteps || this.bytes > this.maxBytes)) this.bytes -= this.undoStack.shift().bytes || 0;
  }
  undo() { const e = this.undoStack.pop(); if (e) { e.undo(); this.redoStack.push(e); } return e; }
  redo() { const e = this.redoStack.pop(); if (e) { e.redo(); this.undoStack.push(e); } return e; }
  clear() { this.undoStack = []; this.redoStack = []; this.bytes = 0; }
}
