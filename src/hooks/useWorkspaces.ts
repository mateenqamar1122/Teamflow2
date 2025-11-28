import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

export type WorkspaceRole = 'owner' | 'admin' | 'manager' | 'member' | 'guest';

export interface WorkspacePermissions {
  projects: { create: boolean; read: boolean; update: boolean; delete: boolean };
  tasks: { create: boolean; read: boolean; update: boolean; delete: boolean };
  calendar: { create: boolean; read: boolean; update: boolean; delete: boolean };
  timeline: { read: boolean; update?: boolean };
  users: { invite: boolean; manage: boolean };
  workspace: { manage: boolean };
}

export interface Workspace {
  id: string;
  name: string;
  description?: string;
  slug: string;
  logo_url?: string;
  settings: {
    timezone: string;
    date_format: string;
    time_format: string;
    currency: string;
    features: {
      time_tracking: boolean;
      calendar: boolean;
      gantt: boolean;
      reports: boolean;
    };
  };
  owner_id: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: WorkspaceRole;
  permissions: WorkspacePermissions;
  invited_by?: string;
  invited_at?: string;
  joined_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Joined data
  user_email?: string;
  user_name?: string;
  user_avatar?: string;
}

export interface WorkspaceInvitation {
  id: string;
  workspace_id: string;
  email: string;
  role: WorkspaceRole;
  permissions: WorkspacePermissions;
  invited_by: string;
  token: string;
  expires_at: string;
  accepted_at?: string;
  created_at: string;
}

export interface CreateWorkspaceData {
  name: string;
  slug: string;
  description?: string;
}

export interface InviteUserData {
  email: string;
  role: WorkspaceRole;
  permissions?: Partial<WorkspacePermissions>;
}

export function useWorkspaces() {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(null);
  const [currentMembership, setCurrentMembership] = useState<WorkspaceMember | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  // Fetch user's workspaces
  const fetchWorkspaces = useCallback(async () => {
    if (!user) {
      console.log('No user found, skipping workspace fetch');
      return;
    }

    console.log('Fetching workspaces for user:', user.id);
    setLoading(true);
    setError(null);

    try {
      // First, get user's workspace memberships
      console.log('Step 1: Fetching workspace memberships...');
      const { data: memberships, error: membershipError } = await supabase
        .from('workspace_members')
        .select('workspace_id, role')
        .eq('user_id', user.id)
        .eq('is_active', true);

      if (membershipError) {
        console.error('Membership query error:', membershipError);
        throw membershipError;
      }

      console.log('Found memberships:', memberships);

      if (!memberships || memberships.length === 0) {
        console.log('No workspace memberships found');
        setWorkspaces([]);
        setLoading(false);
        return;
      }

      const workspaceIds = memberships.map(m => m.workspace_id);
      console.log('Step 2: Fetching workspaces for IDs:', workspaceIds);

      // Then fetch the actual workspaces
      const { data: workspacesData, error: workspacesError } = await supabase
        .from('workspaces')
        .select('*')
        .in('id', workspaceIds)
        .eq('is_active', true);

      if (workspacesError) {
        console.error('Workspaces query error:', workspacesError);
        throw workspacesError;
      }

      console.log('Fetched workspaces:', workspacesData);

      setWorkspaces(workspacesData || []);
    } catch (err) {
      console.error('Error fetching workspaces:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch workspaces');
    } finally {
      setLoading(false);
    }
  }, [user]); // Removed currentWorkspace dependency

  // Switch to a different workspace
  const switchWorkspace = useCallback(async (workspaceId: string) => {
    console.log('Switching to workspace:', workspaceId); // Debug log
    try {
      // Get workspace details
      const { data: workspace, error: workspaceError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', workspaceId)
        .single();

      if (workspaceError) throw workspaceError;
      console.log('Found workspace:', workspace); // Debug log

      // Get user's membership details
      const { data: membership, error: membershipError } = await supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('user_id', user?.id)
        .eq('is_active', true)
        .single();

      if (membershipError) throw membershipError;
      console.log('Found membership:', membership); // Debug log

      setCurrentWorkspace(workspace);
      setCurrentMembership(membership);

      // Store in localStorage for persistence
      localStorage.setItem('currentWorkspaceId', workspaceId);
      console.log('Workspace switched successfully'); // Debug log
    } catch (err) {
      console.error('Error switching workspace:', err);
      setError(err instanceof Error ? err.message : 'Failed to switch workspace');
    }
  }, [user]);

  // Create new workspace
  const createWorkspace = useCallback(async (data: CreateWorkspaceData): Promise<string | null> => {
    if (!user) {
      console.error('No user found for workspace creation');
      return null;
    }

    try {
      console.log('Creating workspace with data:', data);
      console.log('User ID:', user.id);

      const { data: result, error } = await supabase
        .rpc('create_workspace', {
          p_name: data.name,
          p_slug: data.slug,
          p_description: data.description,
          p_owner_id: user.id
        });

      if (error) {
        console.error('Database error creating workspace:', error);
        console.error('Error details:', {
          message: error.message,
          code: error.code,
          details: error.details,
          hint: error.hint
        });
        throw error;
      }

      console.log('Workspace created with ID:', result);

      // Verify the workspace was actually created
      console.log('Verifying workspace creation...');
      const { data: verifyWorkspace, error: verifyError } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', result)
        .single();

      if (verifyError) {
        console.error('Failed to verify workspace creation:', verifyError);
      } else {
        console.log('Verified workspace exists:', verifyWorkspace);
      }

      // Verify the membership was created
      const { data: verifyMembership, error: membershipError } = await supabase
        .from('workspace_members')
        .select('*')
        .eq('workspace_id', result)
        .eq('user_id', user.id);

      if (membershipError) {
        console.error('Failed to verify membership creation:', membershipError);
      } else {
        console.log('Verified membership exists:', verifyMembership);
      }

      // Refresh workspaces
      console.log('Refreshing workspaces...');
      await fetchWorkspaces();

      // Switch to the new workspace
      if (result) {
        console.log('Switching to new workspace:', result);
        await switchWorkspace(result);
      }

      return result;
    } catch (err) {
      console.error('Error creating workspace:', err);
      setError(err instanceof Error ? err.message : 'Failed to create workspace');
      return null;
    }
  }, [user, fetchWorkspaces, switchWorkspace]);

  // Check if user has specific permission
  const hasPermission = useCallback((resource: keyof WorkspacePermissions, action: string): boolean => {
    if (!currentMembership) return false;

    // Owner has all permissions
    if (currentMembership.role === 'owner') return true;

    const resourcePermissions = currentMembership.permissions[resource] as any;
    return resourcePermissions?.[action] || false;
  }, [currentMembership]);

  // Initialize workspace from localStorage
  useEffect(() => {
    if (user) {
      console.log('User found, fetching workspaces...'); // Debug log
      fetchWorkspaces();
    }
  }, [user, fetchWorkspaces]);

  // Separate effect for restoring workspace from localStorage
  useEffect(() => {
    if (user && workspaces.length > 0 && !currentWorkspace) {
      const savedWorkspaceId = localStorage.getItem('currentWorkspaceId');
      if (savedWorkspaceId && workspaces.some(w => w.id === savedWorkspaceId)) {
        console.log('Restoring workspace from localStorage:', savedWorkspaceId); // Debug log
        switchWorkspace(savedWorkspaceId).catch(console.error);
      } else if (workspaces.length > 0) {
        console.log('No saved workspace, switching to first available:', workspaces[0].id); // Debug log
        switchWorkspace(workspaces[0].id).catch(console.error);
      }
    }
  }, [user, workspaces, currentWorkspace, switchWorkspace]);

  return {
    workspaces,
    currentWorkspace,
    currentMembership,
    loading,
    error,
    fetchWorkspaces,
    switchWorkspace,
    createWorkspace,
    hasPermission,
  };
}

export function useWorkspaceMembers(workspaceId?: string) {
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  const fetchMembers = useCallback(async () => {
    if (!workspaceId) return;

    setLoading(true);
    try {
      const { data, error: queryError } = await supabase
        .from('workspace_members')
        .select(`
          *,
          profiles!workspace_members_user_id_fkey(display_name, avatar_url)
        `)
        .eq('workspace_id', workspaceId)
        .eq('is_active', true);

      if (queryError) throw queryError;

      const formattedMembers: WorkspaceMember[] = (data || []).map(member => ({
        ...member,
        user_name: member.profiles?.display_name || 'Unknown User',
        user_avatar: member.profiles?.avatar_url,
      }));

      setMembers(formattedMembers);
    } catch (err) {
      console.error('Error fetching workspace members:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch members');
    } finally {
      setLoading(false);
    }
  }, [workspaceId]);

  const fetchInvitations = useCallback(async () => {
    if (!workspaceId) return;

    try {
      const { data, error: queryError } = await supabase
        .from('workspace_invitations')
        .select('*')
        .eq('workspace_id', workspaceId)
        .is('accepted_at', null)
        .gt('expires_at', new Date().toISOString());

      if (queryError) throw queryError;
      setInvitations(data || []);
    } catch (err) {
      console.error('Error fetching invitations:', err);
    }
  }, [workspaceId]);

  const inviteUser = useCallback(async (data: InviteUserData): Promise<boolean> => {
    if (!workspaceId || !user) return false;

    try {
      const { error } = await supabase
        .from('workspace_invitations')
        .insert({
          workspace_id: workspaceId,
          email: data.email,
          role: data.role,
          permissions: data.permissions,
          invited_by: user.id,
        });

      if (error) throw error;

      await fetchInvitations();
      return true;
    } catch (err) {
      console.error('Error inviting user:', err);
      setError(err instanceof Error ? err.message : 'Failed to invite user');
      return false;
    }
  }, [workspaceId, user, fetchInvitations]);

  const updateMemberRole = useCallback(async (memberId: string, role: WorkspaceRole): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('workspace_members')
        .update({ role })
        .eq('id', memberId);

      if (error) throw error;

      await fetchMembers();
      return true;
    } catch (err) {
      console.error('Error updating member role:', err);
      setError(err instanceof Error ? err.message : 'Failed to update member role');
      return false;
    }
  }, [fetchMembers]);

  const removeMember = useCallback(async (memberId: string): Promise<boolean> => {
    try {
      const { error } = await supabase
        .from('workspace_members')
        .update({ is_active: false })
        .eq('id', memberId);

      if (error) throw error;

      await fetchMembers();
      return true;
    } catch (err) {
      console.error('Error removing member:', err);
      setError(err instanceof Error ? err.message : 'Failed to remove member');
      return false;
    }
  }, [fetchMembers]);

  useEffect(() => {
    if (workspaceId) {
      fetchMembers();
      fetchInvitations();
    }
  }, [workspaceId, fetchMembers, fetchInvitations]);

  return {
    members,
    invitations,
    loading,
    error,
    fetchMembers,
    fetchInvitations,
    inviteUser,
    updateMemberRole,
    removeMember,
  };
}
