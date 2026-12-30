
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "assets": {
                  Row: {
                    "balance": number,"created_at": string,"created_by": string,"household_id": string,"id": string,"kind": string,"name": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "balance"?: number,"created_at"?: string,"created_by"?: string,"household_id"?: string,"id"?: string,"kind"?: string,"name": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "balance"?: number,"created_at"?: string,"created_by"?: string,"household_id"?: string,"id"?: string,"kind"?: string,"name"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "assets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"budgets": {
                  Row: {
                    "category_id": string,"created_at": string,"created_by": string,"household_id": string,"id": string,"monthly_amount": number,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id": string,"created_at"?: string,"created_by"?: string,"household_id"?: string,"id"?: string,"monthly_amount": number,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "category_id"?: string,"created_at"?: string,"created_by"?: string,"household_id"?: string,"id"?: string,"monthly_amount"?: number,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "budgets_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "budgets_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_accounts": {
                  Row: {
                    "calendar_id": string,"calendar_name": string,"created_at": string,"default_visibility": Database["public"]['Enums']["visibility"],"id": string,"label": string,"last_error": string | null,"last_synced_at": string | null,"provider": string,"push_shared": boolean,"status": string,"sync_started_at": string | null,"sync_token": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calendar_id": string,"calendar_name"?: string,"created_at"?: string,"default_visibility"?: Database["public"]['Enums']["visibility"],"id"?: string,"label": string,"last_error"?: string | null,"last_synced_at"?: string | null,"provider": string,"push_shared"?: boolean,"status"?: string,"sync_started_at"?: string | null,"sync_token"?: string | null,"user_id": string
                  }
                  Update: {
                    "calendar_id"?: string,"calendar_name"?: string,"created_at"?: string,"default_visibility"?: Database["public"]['Enums']["visibility"],"id"?: string,"label"?: string,"last_error"?: string | null,"last_synced_at"?: string | null,"provider"?: string,"push_shared"?: boolean,"status"?: string,"sync_started_at"?: string | null,"sync_token"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_accounts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_credentials": {
                  Row: {
                    "account_id": string,"ciphertext": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"ciphertext": string,"updated_at"?: string
                  }
                  Update: {
                    "account_id"?: string,"ciphertext"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_credentials_account_id_fkey"
      columns: ["account_id"]
isOneToOne: true
      referencedRelation: "calendar_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"calendar_feeds": {
                  Row: {
                    "created_at": string,"token": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"token"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "calendar_feeds_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "color_slot": number,"created_at": string,"household_id": string,"icon": string,"id": string,"keywords": (string)[],"kind": Database["public"]['Enums']["money_kind"],"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color_slot"?: number,"created_at"?: string,"household_id"?: string,"icon"?: string,"id"?: string,"keywords"?: (string)[],"kind"?: Database["public"]['Enums']["money_kind"],"name": string,"updated_at"?: string
                  }
                  Update: {
                    "color_slot"?: number,"created_at"?: string,"household_id"?: string,"icon"?: string,"id"?: string,"keywords"?: (string)[],"kind"?: Database["public"]['Enums']["money_kind"],"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "categories_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"event_deletions": {
                  Row: {
                    "account_id": string,"created_at": string,"etag": string | null,"external_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string,"etag"?: string | null,"external_id": string
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"etag"?: string | null,"external_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_deletions_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "calendar_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"event_links": {
                  Row: {
                    "account_id": string,"etag": string | null,"event_id": string,"external_id": string,"local_version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"etag"?: string | null,"event_id": string,"external_id": string,"local_version": string
                  }
                  Update: {
                    "account_id"?: string,"etag"?: string | null,"event_id"?: string,"external_id"?: string,"local_version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "event_links_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "calendar_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "event_links_event_id_fkey"
      columns: ["event_id"]
isOneToOne: false
      referencedRelation: "events"
      referencedColumns: ["id"]
    }
                  ]
                },"events": {
                  Row: {
                    "all_day": boolean,"assignee_id": string | null,"created_at": string,"created_by": string,"description": string | null,"ends_at": string,"exdates": (string)[],"household_id": string,"id": string,"location": string | null,"origin_account_id": string | null,"priority": Database["public"]['Enums']["priority"],"project": Database["public"]['Enums']["project"],"rrule": string | null,"starts_at": string,"tags": (string)[],"title": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day"?: boolean,"assignee_id"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string | null,"ends_at": string,"exdates"?: (string)[],"household_id"?: string,"id"?: string,"location"?: string | null,"origin_account_id"?: string | null,"priority"?: Database["public"]['Enums']["priority"],"project"?: Database["public"]['Enums']["project"],"rrule"?: string | null,"starts_at": string,"tags"?: (string)[],"title": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "all_day"?: boolean,"assignee_id"?: string | null,"created_at"?: string,"created_by"?: string,"description"?: string | null,"ends_at"?: string,"exdates"?: (string)[],"household_id"?: string,"id"?: string,"location"?: string | null,"origin_account_id"?: string | null,"priority"?: Database["public"]['Enums']["priority"],"project"?: Database["public"]['Enums']["project"],"rrule"?: string | null,"starts_at"?: string,"tags"?: (string)[],"title"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "events_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "events_origin_account_fk"
      columns: ["origin_account_id"]
isOneToOne: false
      referencedRelation: "calendar_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"house_contributions": {
                  Row: {
                    "amount": number,"contributed_by": string | null,"created_at": string,"created_by": string,"date": string,"household_id": string,"id": string,"note": string | null,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"contributed_by"?: string | null,"created_at"?: string,"created_by"?: string,"date": string,"household_id"?: string,"id"?: string,"note"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "amount"?: number,"contributed_by"?: string | null,"created_at"?: string,"created_by"?: string,"date"?: string,"household_id"?: string,"id"?: string,"note"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "house_contributions_contributed_by_fkey"
      columns: ["contributed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "house_contributions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "house_contributions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"house_payments": {
                  Row: {
                    "amount": number,"concept": string,"created_at": string,"created_by": string,"due_date": string,"household_id": string,"id": string,"notes": string | null,"paid_date": string | null,"receipt_path": string | null,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"concept": string,"created_at"?: string,"created_by"?: string,"due_date": string,"household_id"?: string,"id"?: string,"notes"?: string | null,"paid_date"?: string | null,"receipt_path"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "amount"?: number,"concept"?: string,"created_at"?: string,"created_by"?: string,"due_date"?: string,"household_id"?: string,"id"?: string,"notes"?: string | null,"paid_date"?: string | null,"receipt_path"?: string | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "house_payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "house_payments_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"house_projects": {
                  Row: {
                    "agency": number,"ajd_pct": number,"appraisal": number,"contingency": number,"created_at": string,"down_payment_pct": number,"furnishing": number,"household_id": string,"id": string,"name": string,"notary": number,"price": number,"region": string,"registry": number,"target_date": string,"updated_at": string,"vat_pct": number
                  }
                  ComputedFields: never
                  Insert: {
                    "agency"?: number,"ajd_pct"?: number,"appraisal"?: number,"contingency"?: number,"created_at"?: string,"down_payment_pct"?: number,"furnishing"?: number,"household_id"?: string,"id"?: string,"name"?: string,"notary"?: number,"price"?: number,"region"?: string,"registry"?: number,"target_date"?: string,"updated_at"?: string,"vat_pct"?: number
                  }
                  Update: {
                    "agency"?: number,"ajd_pct"?: number,"appraisal"?: number,"contingency"?: number,"created_at"?: string,"down_payment_pct"?: number,"furnishing"?: number,"household_id"?: string,"id"?: string,"name"?: string,"notary"?: number,"price"?: number,"region"?: string,"registry"?: number,"target_date"?: string,"updated_at"?: string,"vat_pct"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "house_projects_household_id_fkey"
      columns: ["household_id"]
isOneToOne: true
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"household_invites": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string,"expires_at": string,"household_id": string,"id": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by": string,"expires_at"?: string,"household_id": string,"id"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string,"expires_at"?: string,"household_id"?: string,"id"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_invites_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_invites_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_invites_used_by_fkey"
      columns: ["used_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"household_members": {
                  Row: {
                    "household_id": string,"joined_at": string,"monthly_income": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "household_id": string,"joined_at"?: string,"monthly_income"?: number,"user_id": string
                  }
                  Update: {
                    "household_id"?: string,"joined_at"?: string,"monthly_income"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "household_members_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "household_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"households": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"split_mode": Database["public"]['Enums']["split_mode"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name"?: string,"split_mode"?: Database["public"]['Enums']["split_mode"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"split_mode"?: Database["public"]['Enums']["split_mode"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"mortgage_offers": {
                  Row: {
                    "bank": string,"bonuses": NonNullable<Json>,"created_at": string,"created_by": string,"euribor": number,"fixed_rate": number,"fixed_years": number,"household_id": string,"id": string,"is_favorite": boolean,"notes": string | null,"opening_fee_pct": number,"principal": number,"spread": number,"term_years": number,"type": Database["public"]['Enums']["mortgage_type"],"updated_at": string,"upfront_costs": number,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "bank": string,"bonuses"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string,"euribor"?: number,"fixed_rate"?: number,"fixed_years"?: number,"household_id"?: string,"id"?: string,"is_favorite"?: boolean,"notes"?: string | null,"opening_fee_pct"?: number,"principal": number,"spread"?: number,"term_years": number,"type"?: Database["public"]['Enums']["mortgage_type"],"updated_at"?: string,"upfront_costs"?: number,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "bank"?: string,"bonuses"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string,"euribor"?: number,"fixed_rate"?: number,"fixed_years"?: number,"household_id"?: string,"id"?: string,"is_favorite"?: boolean,"notes"?: string | null,"opening_fee_pct"?: number,"principal"?: number,"spread"?: number,"term_years"?: number,"type"?: Database["public"]['Enums']["mortgage_type"],"updated_at"?: string,"upfront_costs"?: number,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "mortgage_offers_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "mortgage_offers_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_log": {
                  Row: {
                    "key": string,"sent_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"sent_at"?: string,"user_id": string
                  }
                  Update: {
                    "key"?: string,"sent_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_log_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notification_settings": {
                  Row: {
                    "house_payments": boolean,"lead_days": number,"recurring": boolean,"tasks": boolean,"updated_at": string,"user_id": string,"wedding_payments": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "house_payments"?: boolean,"lead_days"?: number,"recurring"?: boolean,"tasks"?: boolean,"updated_at"?: string,"user_id"?: string,"wedding_payments"?: boolean
                  }
                  Update: {
                    "house_payments"?: boolean,"lead_days"?: number,"recurring"?: boolean,"tasks"?: boolean,"updated_at"?: string,"user_id"?: string,"wedding_payments"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_settings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"push_subscriptions": {
                  Row: {
                    "auth": string,"created_at": string,"endpoint": string,"id": string,"p256dh": string,"user_agent": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auth": string,"created_at"?: string,"endpoint": string,"id"?: string,"p256dh": string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Update: {
                    "auth"?: string,"created_at"?: string,"endpoint"?: string,"id"?: string,"p256dh"?: string,"user_agent"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "push_subscriptions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"recurring": {
                  Row: {
                    "active": boolean,"amount": number,"auto_create": boolean,"category_id": string | null,"created_at": string,"created_by": string,"end_date": string | null,"frequency": Database["public"]['Enums']["frequency"],"household_id": string,"id": string,"is_subscription": boolean,"kind": Database["public"]['Enums']["money_kind"],"materialized_until": string,"name": string,"paid_by": string | null,"start_date": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"amount": number,"auto_create"?: boolean,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"end_date"?: string | null,"frequency"?: Database["public"]['Enums']["frequency"],"household_id"?: string,"id"?: string,"is_subscription"?: boolean,"kind"?: Database["public"]['Enums']["money_kind"],"materialized_until"?: string,"name": string,"paid_by"?: string | null,"start_date": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "active"?: boolean,"amount"?: number,"auto_create"?: boolean,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"end_date"?: string | null,"frequency"?: Database["public"]['Enums']["frequency"],"household_id"?: string,"id"?: string,"is_subscription"?: boolean,"kind"?: Database["public"]['Enums']["money_kind"],"materialized_until"?: string,"name"?: string,"paid_by"?: string | null,"start_date"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"settlements": {
                  Row: {
                    "amount": number,"created_at": string,"created_by": string,"date": string,"from_user": string,"household_id": string,"id": string,"note": string | null,"to_user": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"created_by"?: string,"date": string,"from_user": string,"household_id"?: string,"id"?: string,"note"?: string | null,"to_user": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"created_by"?: string,"date"?: string,"from_user"?: string,"household_id"?: string,"id"?: string,"note"?: string | null,"to_user"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "settlements_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_from_user_fkey"
      columns: ["from_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "settlements_to_user_fkey"
      columns: ["to_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"snags": {
                  Row: {
                    "created_at": string,"created_by": string,"description": string,"household_id": string,"id": string,"photo_path": string | null,"room": string,"severity": Database["public"]['Enums']["priority"],"status": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string,"description": string,"household_id"?: string,"id"?: string,"photo_path"?: string | null,"room"?: string,"severity"?: Database["public"]['Enums']["priority"],"status"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"description"?: string,"household_id"?: string,"id"?: string,"photo_path"?: string | null,"room"?: string,"severity"?: Database["public"]['Enums']["priority"],"status"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "snags_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "snags_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"sync_log": {
                  Row: {
                    "account_id": string,"created_at": string,"detail": string,"event_title": string | null,"id": number,"kind": string
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"created_at"?: string,"detail": string,"event_title"?: string | null,"id"?: never,"kind": string
                  }
                  Update: {
                    "account_id"?: string,"created_at"?: string,"detail"?: string,"event_title"?: string | null,"id"?: never,"kind"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sync_log_account_id_fkey"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "calendar_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee_id": string | null,"completed_at": string | null,"created_at": string,"created_by": string,"due_date": string | null,"due_time": string | null,"household_id": string,"id": string,"notes": string | null,"phase": string | null,"position": number,"priority": Database["public"]['Enums']["priority"],"project": Database["public"]['Enums']["project"],"remind_days": number | null,"status": Database["public"]['Enums']["task_status"],"tags": (string)[],"title": string,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string,"due_date"?: string | null,"due_time"?: string | null,"household_id"?: string,"id"?: string,"notes"?: string | null,"phase"?: string | null,"position"?: number,"priority"?: Database["public"]['Enums']["priority"],"project"?: Database["public"]['Enums']["project"],"remind_days"?: number | null,"status"?: Database["public"]['Enums']["task_status"],"tags"?: (string)[],"title": string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "assignee_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"created_by"?: string,"due_date"?: string | null,"due_time"?: string | null,"household_id"?: string,"id"?: string,"notes"?: string | null,"phase"?: string | null,"position"?: number,"priority"?: Database["public"]['Enums']["priority"],"project"?: Database["public"]['Enums']["project"],"remind_days"?: number | null,"status"?: Database["public"]['Enums']["task_status"],"tags"?: (string)[],"title"?: string,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_assignee_id_fkey"
      columns: ["assignee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "amount": number,"category_id": string | null,"created_at": string,"created_by": string,"date": string,"description": string,"household_id": string,"id": string,"import_hash": string | null,"kind": Database["public"]['Enums']["money_kind"],"notes": string | null,"paid_by": string | null,"recurring_id": string | null,"source": string,"split": Database["public"]['Enums']["split_mode"] | null,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"date": string,"description": string,"household_id"?: string,"id"?: string,"import_hash"?: string | null,"kind"?: Database["public"]['Enums']["money_kind"],"notes"?: string | null,"paid_by"?: string | null,"recurring_id"?: string | null,"source"?: string,"split"?: Database["public"]['Enums']["split_mode"] | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "amount"?: number,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"date"?: string,"description"?: string,"household_id"?: string,"id"?: string,"import_hash"?: string | null,"kind"?: Database["public"]['Enums']["money_kind"],"notes"?: string | null,"paid_by"?: string | null,"recurring_id"?: string | null,"source"?: string,"split"?: Database["public"]['Enums']["split_mode"] | null,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_paid_by_fkey"
      columns: ["paid_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_recurring_id_fkey"
      columns: ["recurring_id"]
isOneToOne: false
      referencedRelation: "recurring"
      referencedColumns: ["id"]
    }
                  ]
                },"wedding_items": {
                  Row: {
                    "budgeted": number,"category": string,"contact_email": string | null,"contact_phone": string | null,"contracted": number,"created_at": string,"created_by": string,"household_id": string,"id": string,"name": string,"notes": string | null,"status": string,"updated_at": string,"vendor": string | null,"visibility": Database["public"]['Enums']["visibility"],"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "budgeted"?: number,"category": string,"contact_email"?: string | null,"contact_phone"?: string | null,"contracted"?: number,"created_at"?: string,"created_by"?: string,"household_id"?: string,"id"?: string,"name": string,"notes"?: string | null,"status"?: string,"updated_at"?: string,"vendor"?: string | null,"visibility"?: Database["public"]['Enums']["visibility"],"website"?: string | null
                  }
                  Update: {
                    "budgeted"?: number,"category"?: string,"contact_email"?: string | null,"contact_phone"?: string | null,"contracted"?: number,"created_at"?: string,"created_by"?: string,"household_id"?: string,"id"?: string,"name"?: string,"notes"?: string | null,"status"?: string,"updated_at"?: string,"vendor"?: string | null,"visibility"?: Database["public"]['Enums']["visibility"],"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_items_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wedding_items_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                },"wedding_payments": {
                  Row: {
                    "amount": number,"concept": string,"created_at": string,"created_by": string,"due_date": string,"household_id": string,"id": string,"item_id": string,"paid_date": string | null,"remind_days": number,"updated_at": string,"visibility": Database["public"]['Enums']["visibility"]
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"concept": string,"created_at"?: string,"created_by"?: string,"due_date": string,"household_id"?: string,"id"?: string,"item_id": string,"paid_date"?: string | null,"remind_days"?: number,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Update: {
                    "amount"?: number,"concept"?: string,"created_at"?: string,"created_by"?: string,"due_date"?: string,"household_id"?: string,"id"?: string,"item_id"?: string,"paid_date"?: string | null,"remind_days"?: number,"updated_at"?: string,"visibility"?: Database["public"]['Enums']["visibility"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "wedding_payments_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wedding_payments_household_id_fkey"
      columns: ["household_id"]
isOneToOne: false
      referencedRelation: "households"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "wedding_payments_item_id_fkey"
      columns: ["item_id"]
isOneToOne: false
      referencedRelation: "wedding_items"
      referencedColumns: ["id"]
    }
                  ]
                },"weddings": {
                  Row: {
                    "budget_total": number,"created_at": string,"date": string,"guests": number,"household_id": string,"id": string,"updated_at": string,"venue": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_total"?: number,"created_at"?: string,"date"?: string,"guests"?: number,"household_id"?: string,"id"?: string,"updated_at"?: string,"venue"?: string | null
                  }
                  Update: {
                    "budget_total"?: number,"created_at"?: string,"date"?: string,"guests"?: number,"household_id"?: string,"id"?: string,"updated_at"?: string,"venue"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "weddings_household_id_fkey"
      columns: ["household_id"]
isOneToOne: true
      referencedRelation: "households"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "invite_code": string }; Returns: string
                           },
"create_invite":
{ Args: Record<PropertyKey, never>; Returns: {
              "code": string,
"created_at": string,
"created_by": string,
"expires_at": string,
"household_id": string,
"id": string,
"used_at": string | null,
"used_by": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "household_invites"
        isOneToOne: true
        isSetofReturn: false
      } },
"invite_info":
{ Args: { "invite_code": string }; Returns: {
              "household_name": string,"inviter_name": string
            }[]
                           },
"leave_household":
{ Args: Record<PropertyKey, never>; Returns: string
                           }
          }
          Enums: {
            "frequency": "weekly"|"monthly"|"bimonthly"|"quarterly"|"semiannual"|"yearly","money_kind": "income"|"expense","mortgage_type": "fixed"|"mixed"|"variable","priority": "low"|"medium"|"high"|"urgent","project": "general"|"casa"|"boda","split_mode": "equal"|"proportional","task_status": "todo"|"doing"|"done","visibility": "personal"|"shared"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "frequency": ["weekly", "monthly", "bimonthly", "quarterly", "semiannual", "yearly"],"money_kind": ["income", "expense"],"mortgage_type": ["fixed", "mixed", "variable"],"priority": ["low", "medium", "high", "urgent"],"project": ["general", "casa", "boda"],"split_mode": ["equal", "proportional"],"task_status": ["todo", "doing", "done"],"visibility": ["personal", "shared"]
          }
        }
} as const
