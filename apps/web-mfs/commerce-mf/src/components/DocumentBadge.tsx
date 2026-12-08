import { Badge } from '@vritti/quantum-ui/Badge';
import type React from 'react';
import { Link } from 'react-router-dom';

interface DocumentBadgeProps {
  // Where the document opens; undefined when the user can't open it in this workspace, leaving the badge as text
  path: string | undefined;
  label: React.ReactNode;
}

// An outlined badge naming a document, linking to its page when the user can open it
export const DocumentBadge: React.FC<DocumentBadgeProps> = ({ path, label }) =>
  path ? (
    <Badge variant="outline" asChild>
      <Link to={path}>{label}</Link>
    </Badge>
  ) : (
    <Badge variant="outline">{label}</Badge>
  );
