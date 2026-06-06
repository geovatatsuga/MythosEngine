interface MatchOutput {
  pattern: string;
  id: string;
}

interface TrieNode {
  children: Map<string, TrieNode>;
  fail: TrieNode | null;
  output: MatchOutput[];
  dict: MatchOutput[];
}

export class AhoCorasick {
  private root: TrieNode;
  private hasPatterns = false;
  private caseSensitive: boolean;

  constructor(caseSensitive: boolean) {
    this.caseSensitive = caseSensitive;
    this.root = this.createNode();
  }

  private createNode(): TrieNode {
    return {
      children: new Map(),
      fail: null,
      output: [],
      dict: [],
    };
  }

  /**
   * Adds a pattern to the trie.
   */
  public addPattern(pattern: string, id: string) {
    const trimmed = pattern.trim();
    if (!trimmed) return;
    this.hasPatterns = true;

    let node = this.root;
    const text = this.caseSensitive ? trimmed : trimmed.toLowerCase();
    for (const char of text) {
      let nextNode = node.children.get(char);
      if (!nextNode) {
        nextNode = this.createNode();
        node.children.set(char, nextNode);
      }
      node = nextNode;
    }
    node.output.push({ pattern: trimmed, id });
  }

  /**
   * Constructs the failure links using BFS.
   */
  public build() {
    if (!this.hasPatterns) return;
    const queue: TrieNode[] = [];

    for (const [_, child] of this.root.children) {
      child.fail = this.root;
      queue.push(child);
    }

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const [char, child] of current.children) {
        let fallback = current.fail;
        while (fallback !== null && !fallback.children.has(char)) {
          fallback = fallback.fail;
        }
        child.fail = fallback ? fallback.children.get(char)! : this.root;
        child.dict = [...child.fail.output, ...child.fail.dict];
        queue.push(child);
      }
    }
  }

  private isWordChar(char: string): boolean {
    if (!char) return false;
    return /\p{L}|\p{N}/u.test(char);
  }

  /**
   * Searches the text for matches, returning a Set of matched IDs.
   * Enforces Unicode word boundaries (similar to regex boundary checks).
   */
  public search(text: string): Set<string> {
    const matchedIds = new Set<string>();
    if (!this.hasPatterns || !text.trim()) return matchedIds;

    const normalizedText = this.caseSensitive ? text : text.toLowerCase();
    let node = this.root;

    for (let i = 0; i < normalizedText.length; i++) {
      const char = normalizedText[i];
      while (node !== this.root && !node.children.has(char)) {
        node = node.fail || this.root;
      }
      if (node.children.has(char)) {
        node = node.children.get(char)!;
      }

      const matches = [...node.output, ...node.dict];
      for (const match of matches) {
        const startIdx = i - match.pattern.length + 1;
        const beforeChar = startIdx > 0 ? text[startIdx - 1] : '';
        const afterChar = i + 1 < text.length ? text[i + 1] : '';

        // Only count match if it is bordered by non-word/non-number characters
        if (!this.isWordChar(beforeChar) && !this.isWordChar(afterChar)) {
          matchedIds.add(match.id);
        }
      }
    }

    return matchedIds;
  }
}
