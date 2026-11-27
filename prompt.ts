import { wrapper } from "./decorators.ts";

/** No mutavel da arvore de prompt da execucao atual. */
@wrapper
export class PromptNode {
  /** Itens locais do no, na ordem atual. */
  items: string[] = [];
  /** Filhos diretos do no. */
  children: PromptNode[] = [];

  /** Cria um no com o nome informado. */
  constructor(public name: string) {}

  /** Adiciona texto; strings multilinha sao separadas em itens nao vazios. */
  add_item({ item }: { item: string | string[] }): Promise<PromptNode> {
    const items = typeof item === "string" ? item.split("\n") : item;
    for (const value of items) {
      if (value !== "") this.items.push(value);
    }
    return Promise.resolve(this);
  }

  /** Remove somente a primeira ocorrencia exata de um item. */
  remove_item({ item }: { item: string }): Promise<PromptNode> {
    const index = this.items.indexOf(item);
    if (index !== -1) this.items.splice(index, 1);
    return Promise.resolve(this);
  }

  /** Remove todos os itens locais sem alterar os filhos. */
  clear_items(): Promise<PromptNode> {
    this.items = [];
    return Promise.resolve(this);
  }

  /** Cria e adiciona um filho direto, mesmo que o nome ja exista. */
  add_node({ name }: { name: string }): Promise<PromptNode> {
    const node = new PromptNode(name);
    this.children.push(node);
    return Promise.resolve(node);
  }

  /** Retorna o primeiro nó existente na subárvore ou cria um filho direto. */
  node({ name }: { name: string }): Promise<PromptNode> {
    const existingNode = this.findNode(name);
    if (!existingNode) {
      const newNode = new PromptNode(name);
      this.children.push(newNode);
      return Promise.resolve(newNode);
    }
    return Promise.resolve(existingNode);
  }

  /** Remove todos os filhos diretos com o nome informado. */
  remove_node({ name }: { name: string }): Promise<PromptNode> {
    this.children = this.children.filter((n) => n.name !== name);
    return Promise.resolve(this);
  }

  /** Busca recursivamente o primeiro no com o nome informado. */
  find_node({ name }: { name: string }): Promise<PromptNode | null> {
    if (this.name === name) return Promise.resolve(this);
    return Promise.resolve(this.findNode(name));
  }

  /** Serializa o no e seus filhos como JSON. */
  to_json(): Promise<string> {
    return Promise.resolve(JSON.stringify(this));
  }

  /**
   * Carrega um no sem filhos a partir de JSON.
   *
   * `children` nao vazio nao e suportado nessa operacao.
   */
  from_json({ jsonString }: { jsonString: string }): Promise<void> {
    const parsed = JSON.parse(jsonString) as Record<string, unknown>;
    if (
      parsed === null || typeof parsed !== "object" || Array.isArray(parsed) ||
      !Object.hasOwn(parsed, "name") || !Object.hasOwn(parsed, "items") ||
      !Object.hasOwn(parsed, "children")
    ) {
      throw new TypeError("JSON de PromptNode invalido.");
    }
    if (!Array.isArray(parsed.children)) {
      throw new TypeError("JSON de PromptNode invalido.");
    }
    if (parsed.children.length > 0) {
      throw new TypeError(
        "PromptNode.from_json nao suporta children.",
      );
    }
    this.name = parsed.name as string;
    this.items = parsed.items as string[];
    this.children = [];
    return Promise.resolve();
  }

  /** Renderiza a arvore com marcadores baseados no nome dos nos. */
  to_text(): Promise<string> {
    const formatNode = (node: PromptNode, depth: number): string => {
      const indent = "\t".repeat(depth);
      let result = `${indent}<${node.name}>\n`;
      for (const item of node.items) {
        result += `${item}\n`;
      }
      for (const child of node.children) {
        result += formatNode(child, depth + 1);
      }
      result += `${indent}</${node.name}>\n`;
      return result;
    };
    return Promise.resolve(formatNode(this, 0));
  }

  /** @internal Implementa a busca recursiva sem atravessar a bridge. */
  private findNode(name: string): PromptNode | null {
    for (const child of this.children) {
      if (child.name === name) return child;
      const found = child.findNode(name);
      if (found) return found;
    }
    return null;
  }
}
