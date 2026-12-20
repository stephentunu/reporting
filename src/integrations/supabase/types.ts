export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      anc_reports: {
        Row: {
          ambulating_mothers: number
          cash_amount: number
          created_at: string
          deliveries: number
          first_ancs: number
          id: string
          insurance_counts: NonNullable<Json>
          maternity_cash_discharges: number
          maternity_referrals: number
          maternity_sha_discharges: number
          mpesa_amount: number
          pending_discharge_ins: number
          remarks: string | null
          report_date: string
          reporter_name: string
          revisits: number
          staff_id: string
          total_collection: number
          total_patients: number
        }
        ComputedFields: never
        Insert: {
          ambulating_mothers?: number
          cash_amount?: number
          created_at?: string
          deliveries?: number
          first_ancs?: number
          id?: string
          insurance_counts?: NonNullable<Json>
          maternity_cash_discharges?: number
          maternity_referrals?: number
          maternity_sha_discharges?: number
          mpesa_amount?: number
          pending_discharge_ins?: number
          remarks?: string | null
          report_date: string
          reporter_name: string
          revisits?: number
          staff_id: string
          total_collection?: number
          total_patients?: number
        }
        Update: {
          ambulating_mothers?: number
          cash_amount?: number
          created_at?: string
          deliveries?: number
          first_ancs?: number
          id?: string
          insurance_counts?: NonNullable<Json>
          maternity_cash_discharges?: number
          maternity_referrals?: number
          maternity_sha_discharges?: number
          mpesa_amount?: number
          pending_discharge_ins?: number
          remarks?: string | null
          report_date?: string
          reporter_name?: string
          revisits?: number
          staff_id?: string
          total_collection?: number
          total_patients?: number
        }
        Relationships: []
      }
      audit_events: {
        Row: {
          action: string
          actor_name: string | null
          created_at: string
          details: Json | null
          id: string
          portal: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_name?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          portal: string
        }
        Update: {
          action?: string
          actor_name?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          portal?: string
        }
        Relationships: []
      }
      cashier_reports: {
        Row: {
          ambulance_till: number
          birth_certificate_till: number
          cash: number
          created_at: string
          id: string
          kcb: number
          pending_charges: number
          pochi_la_biashara: number
          remarks: string | null
          report_date: string
          reporter_name: string
          send_money: number
          staff_id: string
          total_collected: number
        }
        ComputedFields: never
        Insert: {
          ambulance_till?: number
          birth_certificate_till?: number
          cash?: number
          created_at?: string
          id?: string
          kcb?: number
          pending_charges?: number
          pochi_la_biashara?: number
          remarks?: string | null
          report_date: string
          reporter_name: string
          send_money?: number
          staff_id: string
          total_collected?: number
        }
        Update: {
          ambulance_till?: number
          birth_certificate_till?: number
          cash?: number
          created_at?: string
          id?: string
          kcb?: number
          pending_charges?: number
          pochi_la_biashara?: number
          remarks?: string | null
          report_date?: string
          reporter_name?: string
          send_money?: number
          staff_id?: string
          total_collected?: number
        }
        Relationships: []
      }
      claims_reports: {
        Row: {
          created_at: string
          id: string
          inpatient_activity: NonNullable<Json>
          inpatient_claimed_total: number
          inpatient_claims: NonNullable<Json>
          inpatient_pending_total: number
          officer_id: string
          officer_name: string
          outpatient_claimed_total: number
          outpatient_claims: NonNullable<Json>
          outpatient_pending_total: number
          remarks: string | null
          report_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inpatient_activity?: NonNullable<Json>
          inpatient_claimed_total?: number
          inpatient_claims: NonNullable<Json>
          inpatient_pending_total?: number
          officer_id: string
          officer_name: string
          outpatient_claimed_total?: number
          outpatient_claims: NonNullable<Json>
          outpatient_pending_total?: number
          remarks?: string | null
          report_date: string
        }
        Update: {
          created_at?: string
          id?: string
          inpatient_activity?: NonNullable<Json>
          inpatient_claimed_total?: number
          inpatient_claims?: NonNullable<Json>
          inpatient_pending_total?: number
          officer_id?: string
          officer_name?: string
          outpatient_claimed_total?: number
          outpatient_claims?: NonNullable<Json>
          outpatient_pending_total?: number
          remarks?: string | null
          report_date?: string
        }
        Relationships: []
      }
      mch_reports: {
        Row: {
          cash_amount: number
          created_at: string
          id: string
          mpesa_amount: number
          payment_counts: NonNullable<Json>
          remarks: string | null
          report_date: string
          reporter_name: string
          staff_id: string
          total_collection: number
          total_patients: number
        }
        ComputedFields: never
        Insert: {
          cash_amount?: number
          created_at?: string
          id?: string
          mpesa_amount?: number
          payment_counts?: NonNullable<Json>
          remarks?: string | null
          report_date: string
          reporter_name: string
          staff_id: string
          total_collection?: number
          total_patients?: number
        }
        Update: {
          cash_amount?: number
          created_at?: string
          id?: string
          mpesa_amount?: number
          payment_counts?: NonNullable<Json>
          remarks?: string | null
          report_date?: string
          reporter_name?: string
          staff_id?: string
          total_collection?: number
          total_patients?: number
        }
        Relationships: []
      }
      reception_reports: {
        Row: {
          admissions: NonNullable<Json>
          admissions_total: number
          created_at: string
          id: string
          outpatients: NonNullable<Json>
          outpatients_total: number
          receptionist_name: string
          remarks: string | null
          report_date: string
          signature_data_url: string | null
          staff_id: string
          unworked_admissions_total: number
          unworked_outpatients_total: number
        }
        ComputedFields: never
        Insert: {
          admissions: NonNullable<Json>
          admissions_total?: number
          created_at?: string
          id?: string
          outpatients: NonNullable<Json>
          outpatients_total?: number
          receptionist_name: string
          remarks?: string | null
          report_date: string
          signature_data_url?: string | null
          staff_id: string
          unworked_admissions_total?: number
          unworked_outpatients_total?: number
        }
        Update: {
          admissions?: NonNullable<Json>
          admissions_total?: number
          created_at?: string
          id?: string
          outpatients?: NonNullable<Json>
          outpatients_total?: number
          receptionist_name?: string
          remarks?: string | null
          report_date?: string
          signature_data_url?: string | null
          staff_id?: string
          unworked_admissions_total?: number
          unworked_outpatients_total?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
