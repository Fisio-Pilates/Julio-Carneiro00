import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Configuração segura do Supabase incompleta." }, 500);
    }

    const authorization = req.headers.get("Authorization") || "";
    const token = authorization.replace(/^Bearer\s+/i, "");
    if (!token) return json({ error: "Sessão não informada." }, 401);

    // Valida a sessão de quem está chamando a função.
    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: callerData, error: callerError } = await authClient.auth.getUser(token);
    if (callerError || !callerData.user) return json({ error: "Sessão inválida ou expirada." }, 401);

    if ((callerData.user.email || "").toLowerCase() !== "julliussouza@gmail.com") {
      return json({ error: "Somente o administrador pode definir senhas." }, 403);
    }

    const body = await req.json();
    const userId = String(body.user_id || "");
    const password = String(body.password || "");
    const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidPattern.test(userId)) return json({ error: "ID de usuário inválido." }, 400);
    if (password.length < 8 || password.length > 72) {
      return json({ error: "A senha deve ter entre 8 e 72 caracteres." }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: targetData, error: targetError } = await adminClient.auth.admin.getUserById(userId);
    if (targetError || !targetData.user) return json({ error: "Conta do colaborador não encontrada." }, 404);
    if ((targetData.user.email || "").toLowerCase() === "julliussouza@gmail.com") {
      return json({ error: "A senha da conta administradora não pode ser alterada por esta função." }, 403);
    }

    const { error: updateError } = await adminClient.auth.admin.updateUserById(userId, { password });
    if (updateError) return json({ error: updateError.message }, 400);

    return json({ success: true });
  } catch (error) {
    console.error("admin-set-password:", error);
    return json({ error: "Erro interno ao atualizar a senha." }, 500);
  }
});
