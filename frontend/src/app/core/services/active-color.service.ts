import { Injectable, signal } from '@angular/core';

export interface SavedCombination {
  id: string;
  title: string;
  harmonyType: string;
  colors: string[];
  savedAt: string;
}

const FAV_COMBOS_KEY = 'smartwall_saved_combinations';

@Injectable({ providedIn: 'root' })
export class ActiveColorService {
  activeHex = signal<string>('#34D399');
  activeName = signal<string>('Celadon Mist');
  selectionCount = signal<number>(0);

  savedCombinations = signal<SavedCombination[]>(this.loadSaved());

  selectColor(hex: string, name: string): void {
    this.activeHex.set(hex);
    this.activeName.set(name);
    this.selectionCount.update((c) => c + 1);
  }

  saveCombination(combo: Omit<SavedCombination, 'savedAt'>): boolean {
    const existing = this.savedCombinations();
    const exists = existing.some((c) => c.id === combo.id && c.colors.join(',') === combo.colors.join(','));
    if (exists) {
      const filtered = existing.filter((c) => !(c.id === combo.id && c.colors.join(',') === combo.colors.join(',')));
      this.savedCombinations.set(filtered);
      localStorage.setItem(FAV_COMBOS_KEY, JSON.stringify(filtered));
      return false;
    }
    const next = [{ ...combo, savedAt: new Date().toISOString() }, ...existing];
    this.savedCombinations.set(next);
    localStorage.setItem(FAV_COMBOS_KEY, JSON.stringify(next));
    return true;
  }

  isCombinationSaved(id: string, colors: string[]): boolean {
    return this.savedCombinations().some((c) => c.id === id && c.colors.join(',') === colors.join(','));
  }

  private loadSaved(): SavedCombination[] {
    try {
      const raw = localStorage.getItem(FAV_COMBOS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
}
