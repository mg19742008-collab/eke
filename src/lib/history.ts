import { supabase } from "./supabase";
import type { ModuleType, OSINTResult, SearchHistoryEntry } from "../types/osint";

export async function saveSearch(type: ModuleType, query: string, result: OSINTResult): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      console.error("No authenticated user");
      return false;
    }

    const { error } = await supabase
      .from("search_history")
      .insert({
        user_id: user.id,
        search_type: type,
        search_value: query,
        results: result
      });

    if (error) {
      console.error("Error saving search:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Exception saving search:", err);
    return false;
  }
}

export async function getHistory(): Promise<SearchHistoryEntry[]> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return [];
    }

    const { data, error } = await supabase
      .from("search_history")
      .select("id, user_id, search_type, search_value, results, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) {
      console.error("Error getting history:", error);
      return [];
    }

    return (data ?? []).map(item => ({
      id: item.id,
      user_id: item.user_id,
      type: item.search_type as ModuleType,
      query: item.search_value,
      result: item.results as OSINTResult,
      created_at: item.created_at
    })) as SearchHistoryEntry[];
  } catch (err) {
    console.error("Exception getting history:", err);
    return [];
  }
}

export async function clearHistory(): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return false;
    }

    const { error } = await supabase
      .from("search_history")
      .delete()
      .eq("user_id", user.id);

    if (error) {
      console.error("Error clearing history:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Exception clearing history:", err);
    return false;
  }
}

export async function deleteSearch(id: string): Promise<boolean> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return false;
    }

    const { error } = await supabase
      .from("search_history")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Error deleting search:", error);
      return false;
    }
    return true;
  } catch (err) {
    console.error("Exception deleting search:", err);
    return false;
  }
}

export async function getSearchById(id: string): Promise<SearchHistoryEntry | null> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return null;
    }

    const { data, error } = await supabase
      .from("search_history")
      .select("id, user_id, search_type, search_value, results, created_at")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id,
      user_id: data.user_id,
      type: data.search_type as ModuleType,
      query: data.search_value,
      result: data.results as OSINTResult,
      created_at: data.created_at
    } as SearchHistoryEntry;
  } catch (err) {
    console.error("Exception getting search:", err);
    return null;
  }
}

export function exportSearchAsJSON(entry: SearchHistoryEntry): void {
  const data = {
    id: entry.id,
    type: entry.type,
    query: entry.query,
    created_at: entry.created_at,
    result: entry.result
  };

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  downloadFile(blob, `search_${entry.type}_${entry.id}.json`);
}

export function exportSearchAsCSV(entry: SearchHistoryEntry): void {
  const result = entry.result as Record<string, unknown>;
  const lines: string[] = [];

  lines.push(`Search Export - ${entry.type}`);
  lines.push(`Query: ${entry.query}`);
  lines.push(`Date: ${new Date(entry.created_at).toLocaleString()}`);
  lines.push("");

  const flattenObject = (obj: Record<string, unknown>, prefix = ""): string[] => {
    const items: string[] = [];
    for (const [key, value] of Object.entries(obj)) {
      const newKey = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        items.push(...flattenObject(value as Record<string, unknown>, newKey));
      } else if (Array.isArray(value)) {
        items.push(`${newKey},"${JSON.stringify(value).replace(/"/g, '""')}"`);
      } else {
        items.push(`${newKey},"${String(value).replace(/"/g, '""')}"`);
      }
    }
    return items;
  };

  if (result) {
    lines.push("Field,Value");
    lines.push(...flattenObject(result));
  }

  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  downloadFile(blob, `search_${entry.type}_${entry.id}.csv`);
}

export function exportSearchAsTXT(entry: SearchHistoryEntry): void {
  const result = entry.result as Record<string, unknown>;
  const lines: string[] = [];

  lines.push(`========================================`);
  lines.push(`Search Export - ${entry.type.toUpperCase()}`);
  lines.push(`========================================`);
  lines.push(``);
  lines.push(`Query: ${entry.query}`);
  lines.push(`Date: ${new Date(entry.created_at).toLocaleString()}`);
  lines.push(`ID: ${entry.id}`);
  lines.push(``);
  lines.push(`----------------------------------------`);
  lines.push(`Results:`);
  lines.push(`----------------------------------------`);

  const printObject = (obj: Record<string, unknown>, indent = 0): void => {
    for (const [key, value] of Object.entries(obj)) {
      const spaces = "  ".repeat(indent);
      if (value && typeof value === "object" && !Array.isArray(value)) {
        lines.push(`${spaces}${key}:`);
        printObject(value as Record<string, unknown>, indent + 1);
      } else if (Array.isArray(value)) {
        lines.push(`${spaces}${key}: [${value.length} items]`);
        value.forEach((item, i) => {
          if (typeof item === "object") {
            lines.push(`${spaces}  [${i}]:`);
            printObject(item as Record<string, unknown>, indent + 2);
          } else {
            lines.push(`${spaces}  [${i}]: ${item}`);
          }
        });
      } else {
        lines.push(`${spaces}${key}: ${value}`);
      }
    }
  };

  if (result) {
    printObject(result);
  }

  lines.push(``);
  lines.push(`========================================`);

  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  downloadFile(blob, `search_${entry.type}_${entry.id}.txt`);
}

function downloadFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
