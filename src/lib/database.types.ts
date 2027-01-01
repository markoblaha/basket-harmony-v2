// Typy databázy. Základ je vygenerovaný zo Supabase (generate_typescript_types);
// Insert/Update sú zúžené podľa skutočných oprávnení (kam aplikácia smie zapisovať).
// Po zmene databázy treba typy aktualizovať.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type SessionRow = {
  ended_at: string | null;
  expires_at: string;
  household_id: string;
  id: string;
  list_id: string;
  shopper_id: string;
  started_at: string;
  status: Database["public"]["Enums"]["session_status"];
};

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      addition_requests: {
        Row: {
          category_id: string;
          client_op_id: string | null;
          created_at: string;
          decided_at: string | null;
          decided_by: string | null;
          household_id: string;
          id: string;
          list_id: string;
          name: string;
          note: string | null;
          quantity: number | null;
          requested_by: string | null;
          requested_for: string;
          responded_at: string | null;
          response_note: string | null;
          resulting_item_id: string | null;
          session_id: string;
          status: Database["public"]["Enums"]["request_status"];
          unit: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      book_recipes: {
        Row: {
          active_minutes: number | null; batch: number | null; category: string; check_data: Json | null; created_at: string; cuisine: string | null;
          difficulty: number; dish_id: string; id: string; image_path: string | null; image_status: string; ingredients: Json; meat: string; minutes: number;
          name: string; portions: number; portions_guess: boolean; scale: string | null; status: string; steps: Json; store: string | null; tags: string[];
          tools: string[]; updated_at: string; variant_key: string; verification: Json; version: number; wait: string | null; lang: string; image_count: number; subcategory: string | null; yield_text: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["book_recipes"]["Row"]> & { id: string; dish_id: string; name: string; category: string; minutes: number; portions: number; ingredients: Json; steps: Json };
        Update: Partial<Database["public"]["Tables"]["book_recipes"]["Row"]>;
        Relationships: [];
      };
      book_sources: {
        Row: { is_anchor: boolean; k: string; name: string; portions: number | null; rating: number | null; recipe_id: string; site: string; url: string; votes: number | null };
        Insert: Partial<Database["public"]["Tables"]["book_sources"]["Row"]> & { recipe_id: string; k: string; name: string; site: string; url: string };
        Update: Partial<Database["public"]["Tables"]["book_sources"]["Row"]>;
        Relationships: [];
      };
      book_dishes: {
        Row: { category: string; created_at: string; cuisine: string; family: string | null; id: string; name_sk: string; notes: string | null; priority: number; status: string };
        Insert: Partial<Database["public"]["Tables"]["book_dishes"]["Row"]> & { id: string; name_sk: string; category: string };
        Update: Partial<Database["public"]["Tables"]["book_dishes"]["Row"]>;
        Relationships: [];
      };
      categories: {
        Row: { emoji: string; everyday: boolean; id: string; name: string; sort_order: number };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      category_memory: {
        Row: { category_id: string; household_id: string; name_key: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      recipes: {
        Row: {
          ai: boolean;
          category: string;
          created_at: string;
          created_by: string | null;
          difficulty: number;
          household_id: string;
          icon: string | null;
          id: string;
          ingredients: Json;
          meat: string;
          minutes: number;
          name: string;
          portions: number;
          qa: Json;
          source: string | null;
          source_url: string | null;
          steps: Json;
          tags: string[];
          updated_at: string;
        };
        Insert: {
          ai?: boolean;
          category?: string;
          difficulty?: number;
          household_id: string;
          icon?: string | null;
          ingredients?: Json;
          meat?: string;
          minutes?: number;
          name: string;
          portions?: number;
          qa?: Json;
          source?: string | null;
          source_url?: string | null;
          steps?: Json;
          tags?: string[];
        };
        Update: {
          category?: string;
          difficulty?: number;
          icon?: string | null;
          ingredients?: Json;
          meat?: string;
          minutes?: number;
          name?: string;
          portions?: number;
          qa?: Json;
          source?: string | null;
          source_url?: string | null;
          steps?: Json;
          tags?: string[];
        };
        Relationships: [];
      };
      recipe_favorites: {
        Row: { created_at: string; household_id: string; recipe_key: string; user_id: string };
        Insert: { household_id: string; recipe_key: string };
        Update: never;
        Relationships: [];
      };
      recipe_likes: {
        Row: { household_id: string; user_id: string; recipe_key: string; created_at: string };
        Insert: { household_id: string; recipe_key: string };
        Update: never;
        Relationships: [];
      };
      recipe_plans: {
        Row: {
          cook_seconds: number | null;
          /** Deň v pláne týždňa (nepovinný). */
          planned_on: string | null;
          cooked_at: string | null;
          cooked_by: string | null;
          created_at: string;
          created_by: string | null;
          /** suroviny označené pri pridaní do zoznamu „mám doma“ (nekupujú sa): [{k, n}] */
          home: Json | null;
          household_id: string;
          id: string;
          list_id: string | null;
          /** jedlo dňa: breakfast | lunch | dinner | snack; null = neurčené */
          meal: string | null;
          /** navarené dopredu: plán, z ktorého jedlo zostane */
          leftover_of: string | null;
          portions: number;
          recipe_key: string;
          recipe_name: string;
          status: Database["public"]["Enums"]["recipe_plan_status"];
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      recipe_taste: {
        Row: { again: boolean | null; household_id: string; note: string | null; recipe_key: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      used_up: {
        Row: { bought_on: string; created_at: string; household_id: string; name_key: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      favorite_tiles: {
        Row: {
          created_at: string;
          household_id: string;
          id: string;
          item_name: string;
          label: string;
          position: number;
          user_id: string;
        };
        Insert: { household_id: string; item_name: string; label: string; position?: number };
        Update: { item_name?: string; label?: string; position?: number };
        Relationships: [];
      };
      household_invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          created_by: string | null;
          expires_at: string;
          household_id: string;
          id: string;
          status: Database["public"]["Enums"]["invitation_status"];
          token_hash: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      household_members: {
        Row: {
          household_id: string;
          joined_at: string;
          role: Database["public"]["Enums"]["member_role"];
          user_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      households: {
        Row: { created_at: string; created_by: string | null; id: string; name: string; pantry: string[] | null };
        Insert: never;
        Update: { name?: string };
        Relationships: [];
      };
      profiles: {
        Row: { created_at: string; display_name: string; id: string; updated_at: string };
        Insert: never;
        Update: { display_name?: string };
        Relationships: [];
      };
      receipt_items: {
        Row: {
          category_id: string;
          discount: number;
          household_id: string;
          id: string;
          line_total: number;
          name_key: string;
          position: number;
          product_id: string | null;
          quantity: number;
          raw_name: string;
          receipt_id: string;
          unit: string | null;
          unit_price: number | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      products: {
        Row: {
          brand: string | null;
          category_id: string;
          category_manual: boolean;
          created_at: string;
          household_id: string;
          id: string;
          kind: string | null;
          kind_manual: boolean;
          merged_into: string | null;
          name: string;
          normalized: boolean;
          product_key: string;
          size_unit: "g" | "ml" | "ks" | null;
          size_value: number | null;
          /** odkiaľ je veľkosť: user = zadal človek, trip = odpoveď z obchodu po bločku, null = z bločka / AI */
          size_source: "user" | "trip" | null;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      product_aliases: {
        Row: { household_id: string; name_key: string; product_id: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      budgets: {
        Row: { amount: number | null; category_id: string | null; household_id: string; id: string; updated_at: string };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      list_estimates: {
        // Odhad zoznamu uložený pri začatí nákupu (zapisuje len save_list_estimate).
        Row: {
          list_id: string;
          household_id: string;
          created_by: string | null;
          created_at: string;
          total: number;
          lo: number | null;
          hi: number | null;
          priced: number;
          items: number;
          lines: Json;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      pack_answers: {
        // Odpoveď z obchodu „koľko je v balení“ pri položke nákupu (zapisujú len answer_pack / resolve_pack_answer).
        Row: {
          id: string;
          household_id: string;
          list_id: string;
          item_id: string | null;
          name: string;
          size_value: number;
          size_unit: "g" | "ml" | "ks";
          state: "pending" | "applied" | "conflict" | "unmatched" | "dismissed";
          product_id: string | null;
          receipt_item_id: string | null;
          prev_value: number | null;
          prev_unit: "g" | "ml" | "ks" | null;
          answered_by: string | null;
          created_at: string;
          resolved_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ai_usage: {
        Row: {
          cost_usd: number;
          created_at: string;
          fn: string;
          household_id: string | null;
          id: number;
          input_tokens: number;
          model: string;
          ok: boolean;
          output_tokens: number;
          receipt_id: string | null;
          thinking_tokens: number;
        };
        // Zapisuje iba server (edge funkcie); aplikácia môže len čítať.
        Insert: never;
        Update: never;
        Relationships: [];
      };
      receipt_pages: {
        Row: {
          created_at: string;
          household_id: string;
          id: string;
          image_checksum: string;
          image_path: string;
          position: number;
          receipt_id: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      receipts: {
        Row: {
          category_id: string | null;
          created_at: string;
          currency: string;
          discount_total: number | null;
          duplicate_of: string | null;
          error_text: string | null;
          household_id: string;
          id: string;
          image_checksum: string;
          image_path: string;
          items_sum: number | null;
          list_id: string | null;
          match_score: number | null;
          origin: "RECEIPT" | "BANK" | "MANUAL";
          purchased_on: string | null;
          purchased_time: string | null;
          queued_at: string | null;
          read_attempts: number;
          read_started_at: string | null;
          review_reason: string | null;
          source: string;
          status: Database["public"]["Enums"]["receipt_status"];
          store_key: string | null;
          store_name: string | null;
          total: number | null;
          updated_at: string;
          uploaded_by: string | null;
        };
        Insert: never;
        Update: { category_id?: string | null; purchased_on?: string | null; store_name?: string | null; total?: number | null };
        Relationships: [];
      };
      shopping_list_items: {
        Row: {
          added_by: string | null;
          category_id: string;
          client_op_id: string | null;
          created_at: string;
          household_id: string;
          id: string;
          list_id: string;
          name: string;
          /** čo chcú recepty: [{r, n, k, f, q, u}] (recept, výrobok, potravina, množstvo, jednotka); null = vlastná/staršia */
          needs: Json | null;
          note: string | null;
          purchased_at: string | null;
          purchased_by: string | null;
          quantity: number | null;
          /** množstvo položky z receptu zmenil človek ručne – recepty menia len poznámku */
          qty_manual: boolean;
          /** kľúče receptov (recipe_plans.recipe_key), pre ktoré položka je; null = nie z receptu / staršia */
          recipe_keys: string[] | null;
          status: Database["public"]["Enums"]["item_status"];
          unit: string | null;
          updated_at: string;
        };
        Insert: never;
        Update: {
          category_id?: string;
          name?: string;
          note?: string | null;
          quantity?: number | null;
          status?: Database["public"]["Enums"]["item_status"];
          unit?: string | null;
        };
        Relationships: [];
      };
      shopping_lists: {
        Row: {
          created_at: string;
          completed_at: string | null;
          created_by: string | null;
          household_id: string;
          id: string;
          is_archived: boolean;
          is_private: boolean;
          name: string;
          note: string | null;
          planned_for: string | null;
          /** Čas nákupu „17:30:00“ (nepovinný). */
          planned_time: string | null;
          receipt_id: string | null;
          receipt_state: "NONE" | "LATER" | "ATTACHED";
          /** Obchod zoznamu (kľúč appky: lidl, billa…); null = neuvedený, appka ho skúsi rozpoznať z názvu. */
          store_key: string | null;
          updated_at: string;
        };
        Insert: { household_id: string; name: string; is_private?: boolean; planned_for?: string | null; planned_time?: string | null; note?: string | null; store_key?: string | null };
        Update: { is_archived?: boolean; name?: string; is_private?: boolean; planned_for?: string | null; planned_time?: string | null; note?: string | null; store_key?: string | null };
        Relationships: [];
      };
      shopping_sessions: {
        Row: SessionRow;
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      ai_cost_monthly: {
        Row: {
          calls: number | null;
          cost_per_receipt_usd: number | null;
          cost_usd: number | null;
          fn: string | null;
          household_id: string | null;
          month: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string };
      accept_request: { Args: { p_request_id: string }; Returns: Json };
      ai_allow: { Args: { p_household_id: string; p_fn: string }; Returns: undefined };
      item_catalog: { Args: { p_household_id: string }; Returns: Json };
      plan_leftover: { Args: { p_plan_id: string; p_day: string | null }; Returns: undefined };
      set_taste: { Args: { p_household_id: string; p_recipe_key: string; p_again: boolean | null; p_note: string | null }; Returns: undefined };
      set_used_up: { Args: { p_household_id: string; p_name_key: string; p_bought_on: string; p_used: boolean }; Returns: undefined };
      health_data: { Args: { p_household_id: string }; Returns: Json };
      save_list_estimate: {
        Args: { p_list_id: string; p_total: number; p_lo: number | null; p_hi: number | null; p_priced: number; p_items: number; p_lines: Json };
        Returns: undefined;
      };
      estimate_accuracy: { Args: { p_household_id: string }; Returns: Json };
      prepare_account_deletion: { Args: Record<PropertyKey, never>; Returns: Json };
      save_push_subscription: { Args: { p_endpoint: string; p_p256dh: string; p_auth: string; p_locale: string; p_prefs: Json }; Returns: undefined };
      remove_push_subscription: { Args: { p_endpoint: string }; Returns: undefined };
      set_push_prefs: { Args: { p_prefs: Json; p_locale: string }; Returns: undefined };
      add_item: {
        Args: {
          p_category_guess?: string;
          p_category_id?: string;
          p_client_op_id?: string;
          p_list_id: string;
          p_name: string;
          p_note?: string;
          p_quantity?: number;
          p_unit?: string;
        };
        Returns: Json;
      };
      confirm_receipt: { Args: { p_receipt_id: string }; Returns: undefined };
      create_household: { Args: { p_name: string }; Returns: string };
      create_invitation: { Args: { p_household_id: string }; Returns: Json };
      end_shopping: { Args: { p_session_id: string }; Returns: SessionRow };
      finish_shopping: { Args: { p_session_id: string; p_unbought?: "MOVE" | "KEEP" }; Returns: string | null };
      move_item: { Args: { p_item_id: string; p_target_list?: string; p_new_name?: string }; Returns: string };
      merge_lists: { Args: { p_target: string; p_sources: string[] }; Returns: Json };
      unmerge_lists: { Args: { p_target: string; p_undo: Json }; Returns: undefined };
      invitation_preview: { Args: { p_token: string }; Returns: Json };
      leave_household: { Args: { p_household_id: string }; Returns: undefined };
      analytics_overview: {
        Args: { p_from: string; p_household_id: string; p_prev_from: string; p_prev_to: string; p_scope?: string; p_to: string };
        Returns: Json;
      };
      analytics_category: {
        Args: { p_category_id: string; p_from: string; p_household_id: string; p_prev_from: string; p_prev_to: string; p_to: string };
        Returns: Json;
      };
      analytics_store: {
        Args: { p_from: string; p_household_id: string; p_prev_from: string; p_prev_to: string; p_store_key: string; p_to: string };
        Returns: Json;
      };
      analytics_kind: {
        Args: { p_from: string; p_household_id: string; p_kind_key: string; p_prev_from: string; p_prev_to: string; p_to: string };
        Returns: Json;
      };
      set_product_kind: { Args: { p_kind: string; p_product_id: string }; Returns: Database["public"]["Tables"]["products"]["Row"] };
      analytics_price_kind: { Args: { p_household_id: string; p_kind_key: string }; Returns: Json };
      analytics_price_product: { Args: { p_product_id: string }; Returns: Json };
      analytics_price_store: { Args: { p_household_id: string; p_store_key: string }; Returns: Json };
      analytics_missing_sizes: { Args: { p_household_id: string }; Returns: Json };
      analytics_daily: { Args: { p_household_id: string; p_from: string; p_to: string; p_category_id?: string | null; p_store_key?: string | null }; Returns: Json };
      set_product_size: { Args: { p_product_id: string; p_size_unit: string; p_size_value: number }; Returns: Database["public"]["Tables"]["products"]["Row"] };
      analytics_products: { Args: { p_household_id: string }; Returns: Json };
      analytics_product: { Args: { p_product_id: string }; Returns: Json };
      list_price_hints: { Args: { p_list_id: string }; Returns: Json };
      set_budget: { Args: { p_amount: number | null; p_category_id: string | null; p_household_id: string }; Returns: undefined };
      update_product: {
        Args: {
          p_brand: string | null;
          p_category_id: string;
          p_name: string;
          p_product_id: string;
          p_size_unit: string | null;
          p_size_value: number | null;
        };
        Returns: Database["public"]["Tables"]["products"]["Row"];
      };
      preview_bank_payments: { Args: { p_household_id: string; p_rows: Json }; Returns: Json };
      import_bank_payments: { Args: { p_household_id: string; p_rows: Json }; Returns: number };
      add_manual_expense: {
        Args: { p_amount: number; p_category_id: string; p_date: string; p_household_id: string; p_name: string };
        Returns: string;
      };
      add_trip_expense: { Args: { p_list_id: string; p_amount: number; p_store?: string }; Returns: string };
      merge_products: { Args: { p_sources: string[]; p_target: string }; Returns: string };
      save_receipt_item: {
        Args: {
          p_category_id?: string;
          p_discount?: number;
          p_item_id: string | null;
          p_line_total: number;
          p_name: string;
          p_quantity?: number;
          p_receipt_id: string;
        };
        Returns: Database["public"]["Tables"]["receipts"]["Row"];
      };
      remove_receipt_item: {
        Args: { p_item_id: string };
        Returns: Database["public"]["Tables"]["receipts"]["Row"];
      };
      merge_receipts: { Args: { p_receipt_ids: string[] }; Returns: string };
      queue_receipt: { Args: { p_receipt_id: string }; Returns: undefined };
      register_receipt: {
        Args: { p_checksum: string; p_ext?: string; p_household_id: string; p_source?: string };
        Returns: { already_exists: boolean; path: string; receipt_id: string }[];
      };
      register_receipt_page: {
        Args: { p_checksum: string; p_ext?: string; p_receipt_id: string };
        Returns: { already_exists: boolean; owner_receipt_id: string; path: string }[];
      };
      reject_request: { Args: { p_request_id: string }; Returns: Json };
      set_receipt_later: { Args: { p_later?: boolean; p_list_id: string }; Returns: undefined };
      attach_receipt_to_list: { Args: { p_list_id: string; p_receipt_id: string }; Returns: undefined };
      receipt_match_candidates: { Args: { p_receipt_id: string }; Returns: Json };
      receipt_match_suggestions: { Args: { p_household_id: string }; Returns: Json };
      dismiss_receipt_match: { Args: { p_receipt_id: string }; Returns: undefined };
      plan_recipes: {
        Args: { p_household_id: string; p_list_id?: string | null; p_new_list?: Json | null; p_items: Json; p_recipes: Json };
        Returns: Json;
      };
      cook_recipe: {
        Args: { p_household_id: string; p_recipe_key: string; p_recipe_name: string; p_portions: number; p_seconds?: number | null };
        Returns: string;
      };
      set_recipe_plan_status: { Args: { p_plan_id: string; p_status: string }; Returns: undefined };
      remove_recipe_plan: { Args: { p_plan_id: string; p_item_ids?: string[] }; Returns: Json };
      remove_list_recipe: {
        Args: { p_list_id: string; p_recipe_key: string; p_item_ids?: string[]; p_updates?: Json | null; p_dismiss?: boolean };
        Returns: Json;
      };
      set_pantry: { Args: { p_household_id: string; p_keys: string[] }; Returns: string[] };
      set_item_home: { Args: { p_item_id: string }; Returns: Json };
      answer_pack: { Args: { p_item_id: string; p_size_value: number | null; p_size_unit: string | null }; Returns: Json };
      pack_review: { Args: { p_household_id: string }; Returns: Json };
      resolve_pack_answer: { Args: { p_answer_id: string; p_action: string; p_line_id?: string }; Returns: string };
      unset_item_home: { Args: { p_list_id: string; p_item: Json }; Returns: Json };
      reply_request: { Args: { p_message: string; p_request_id: string }; Returns: undefined };
      frequent_items: {
        Args: { p_household_id: string; p_limit?: number };
        Returns: { category_id: string; name: string; times: number }[];
      };
      staple_items: {
        Args: { p_household_id: string; p_limit?: number };
        Returns: { name: string; category_id: string; score: number; share: number; due: number }[];
      };
      remove_member: { Args: { p_household_id: string; p_user_id: string }; Returns: undefined };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      start_shopping: { Args: { p_list_id: string }; Returns: SessionRow };
      log_voice_live: { Args: { p_household_id: string; p_seconds: number }; Returns: undefined };
      log_client_error: { Args: { p_kind: string; p_message: string; p_stack: string; p_route: string; p_build: string; p_agent: string }; Returns: undefined };
    };
    Enums: {
      invitation_status: "PENDING" | "ACCEPTED" | "REVOKED";
      item_status: "OPEN" | "PURCHASED" | "UNAVAILABLE";
      member_role: "OWNER" | "MEMBER";
      receipt_status: "PROCESSING" | "OK" | "NEEDS_REVIEW" | "FAILED";
      recipe_plan_status: "PENDING" | "COOKED" | "DISMISSED";
      request_status: "PENDING" | "ACCEPTED" | "REJECTED" | "EXPIRED";
      session_status: "ACTIVE" | "ENDED" | "EXPIRED";
    };
    CompositeTypes: { [_ in never]: never };
  };
};

type PublicTables = Database["public"]["Tables"];
export type Row<T extends keyof PublicTables> = PublicTables[T]["Row"];
export type Enum<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
