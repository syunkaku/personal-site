#!/bin/sh
set -eu

cd "$(dirname "$0")"

exec emacs -Q --batch \
  --eval '(package-initialize)' \
  --eval '(load (locate-user-emacs-file "lisp/org-publish-personal-site.el"))' \
  --eval '(org-publish-personal-site-register default-directory)' \
  --funcall org-publish-personal-site
