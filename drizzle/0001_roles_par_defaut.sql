-- Rôles livrés avec le CMS (modifiables dans l'admin, sauf Administrateur qui a tout).
INSERT INTO `roles` (`id`, `name`, `description`, `permissions`, `is_system`, `created_at`) VALUES
('administrateur', 'Administrateur', 'Accès complet au site et au back-office.', '[]', 1, 0),
('editeur', 'Éditeur', 'Crée, modifie et publie tous les contenus et les images.',
 '["content.create","content.edit_own","content.edit_all","content.publish","content.delete","media.upload","media.delete"]', 1, 0),
('auteur', 'Auteur', 'Crée et publie ses propres contenus.',
 '["content.create","content.edit_own","content.publish","media.upload"]', 1, 0),
('contributeur', 'Contributeur', 'Rédige des brouillons, publiés par un éditeur.',
 '["content.create","content.edit_own"]', 1, 0);
