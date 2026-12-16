/** One private token per browser. It proves "this is the same person" for orders and chats. */
export function getSessionToken(): string {
  let tok = localStorage.getItem("annyflora_chat_token");
  if (!tok) {
    tok = crypto.randomUUID().replace(/-/g, "");
    localStorage.setItem("annyflora_chat_token", tok);
  }
  return tok;
}
