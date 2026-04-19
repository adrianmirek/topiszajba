export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      galleries: {
        Row: {
          id: string;
          slug: string;
          event_name: string;
          event_date: string;
          description: string | null;
          cover_image_id: string | null;
          image_count: number;
          published: boolean;
          sort_order: number | null;
          google_drive_folder_id: string;
          folder: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          event_name: string;
          event_date: string;
          description?: string | null;
          cover_image_id?: string | null;
          image_count?: number;
          published?: boolean;
          sort_order?: number | null;
          google_drive_folder_id: string;
          folder: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          event_name?: string;
          event_date?: string;
          description?: string | null;
          cover_image_id?: string | null;
          image_count?: number;
          published?: boolean;
          sort_order?: number | null;
          google_drive_folder_id?: string;
          folder?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "galleries_cover_image_id_fkey";
            columns: ["cover_image_id"];
            isOneToOne: false;
            referencedRelation: "images";
            referencedColumns: ["id"];
          },
        ];
      };
      images: {
        Row: {
          id: string;
          gallery_id: string;
          original_drive_id: string;
          filename: string;
          thumbnail_path: string;
          display_path: string;
          thumbnail_width: number;
          thumbnail_height: number;
          display_width: number;
          display_height: number;
          thumbnail_size_bytes: number | null;
          display_size_bytes: number | null;
          sort_order: number;
          price: number | null;
          currency: string | null;
          watermark_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          gallery_id: string;
          original_drive_id: string;
          filename: string;
          thumbnail_path: string;
          display_path: string;
          thumbnail_width: number;
          thumbnail_height: number;
          display_width: number;
          display_height: number;
          thumbnail_size_bytes?: number | null;
          display_size_bytes?: number | null;
          sort_order?: number;
          price?: number | null;
          currency?: string | null;
          watermark_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          gallery_id?: string;
          original_drive_id?: string;
          filename?: string;
          thumbnail_path?: string;
          display_path?: string;
          thumbnail_width?: number;
          thumbnail_height?: number;
          display_width?: number;
          display_height?: number;
          thumbnail_size_bytes?: number | null;
          display_size_bytes?: number | null;
          sort_order?: number;
          price?: number | null;
          currency?: string | null;
          watermark_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "images_gallery_id_fkey";
            columns: ["gallery_id"];
            isOneToOne: false;
            referencedRelation: "galleries";
            referencedColumns: ["id"];
          },
        ];
      };
      contact_submissions: {
        Row: {
          id: string;
          user_id: string | null;
          email: string;
          description: string;
          attachment_name: string | null;
          attachment_data: string | null;
          attachment_type: string | null;
          attachment_size: number | null;
          status: "pending" | "read" | "responded" | "closed";
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          email: string;
          description: string;
          attachment_name?: string | null;
          attachment_data?: string | null;
          attachment_type?: string | null;
          attachment_size?: number | null;
          status?: "pending" | "read" | "responded" | "closed";
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          email?: string;
          description?: string;
          attachment_name?: string | null;
          attachment_data?: string | null;
          attachment_type?: string | null;
          attachment_size?: number | null;
          status?: "pending" | "read" | "responded" | "closed";
          created_at?: string;
        };
        Relationships: [];
      };
      ratings: {
        Row: {
          id: string;
          user_id: string | null;
          score: number;
          comment: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          score: number;
          comment?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          score?: number;
          comment?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      sync_logs: {
        Row: {
          id: string;
          started_at: string;
          completed_at: string | null;
          galleries_added: number;
          galleries_updated: number;
          images_added: number;
          images_skipped: number;
          errors: Json;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          started_at?: string;
          completed_at?: string | null;
          galleries_added?: number;
          galleries_updated?: number;
          images_added?: number;
          images_skipped?: number;
          errors?: Json;
          status?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          started_at?: string;
          completed_at?: string | null;
          galleries_added?: number;
          galleries_updated?: number;
          images_added?: number;
          images_skipped?: number;
          errors?: Json;
          status?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}

type DefaultSchema = Database[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? (Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      Database[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"] | { schema: keyof Database },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"] | { schema: keyof Database },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof Database }
  ? Database[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"] | { schema: keyof Database },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof Database;
  }
    ? keyof Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof Database }
  ? Database[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;
