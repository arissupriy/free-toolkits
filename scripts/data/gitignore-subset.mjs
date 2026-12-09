// Kurasi subset .gitignore #123 (delta 08-12, keputusan §7.5(b) konsep
// Kategori 8 — menutup U6/U7). Subset dipilih dari template populer
// lintas bahasa/framework/editor/OS pada repo github/gitignore
// (CC0-1.0). Daftar ini EKSPLISIT: template di luar daftar tidak
// diklaim ada; UI selalu melabeli hasil sebagai "subset terkurasi".
// sourcePath adalah path persis di repo sumber pada commit terkunci —
// atribusi per template (Jebakan 14: lisensinya CC0-1.0, BUKAN MIT).
export const GITIGNORE_SUBSET = [
  // Bahasa & runtime
  { id: 'node', name: 'Node.js', category: 'Bahasa & Runtime', sourcePath: 'Node.gitignore' },
  { id: 'python', name: 'Python', category: 'Bahasa & Runtime', sourcePath: 'Python.gitignore' },
  { id: 'java', name: 'Java', category: 'Bahasa & Runtime', sourcePath: 'Java.gitignore' },
  { id: 'go', name: 'Go', category: 'Bahasa & Runtime', sourcePath: 'Go.gitignore' },
  { id: 'rust', name: 'Rust', category: 'Bahasa & Runtime', sourcePath: 'Rust.gitignore' },
  { id: 'c', name: 'C', category: 'Bahasa & Runtime', sourcePath: 'C.gitignore' },
  { id: 'cpp', name: 'C++', category: 'Bahasa & Runtime', sourcePath: 'C++.gitignore' },
  { id: 'dotnet', name: '.NET', category: 'Bahasa & Runtime', sourcePath: 'Dotnet.gitignore' },
  { id: 'ruby', name: 'Ruby', category: 'Bahasa & Runtime', sourcePath: 'Ruby.gitignore' },
  { id: 'swift', name: 'Swift', category: 'Bahasa & Runtime', sourcePath: 'Swift.gitignore' },
  { id: 'kotlin', name: 'Kotlin', category: 'Bahasa & Runtime', sourcePath: 'Kotlin.gitignore' },
  { id: 'dart', name: 'Dart', category: 'Bahasa & Runtime', sourcePath: 'Dart.gitignore' },
  { id: 'elixir', name: 'Elixir', category: 'Bahasa & Runtime', sourcePath: 'Elixir.gitignore' },
  { id: 'haskell', name: 'Haskell', category: 'Bahasa & Runtime', sourcePath: 'Haskell.gitignore' },
  { id: 'lua', name: 'Lua', category: 'Bahasa & Runtime', sourcePath: 'Lua.gitignore' },
  { id: 'perl', name: 'Perl', category: 'Bahasa & Runtime', sourcePath: 'Perl.gitignore' },
  { id: 'r', name: 'R', category: 'Bahasa & Runtime', sourcePath: 'R.gitignore' },
  { id: 'scala', name: 'Scala', category: 'Bahasa & Runtime', sourcePath: 'Scala.gitignore' },
  { id: 'zig', name: 'Zig', category: 'Bahasa & Runtime', sourcePath: 'Zig.gitignore' },
  { id: 'deno', name: 'Deno', category: 'Bahasa & Runtime', sourcePath: 'Deno.gitignore' },
  { id: 'bun', name: 'Bun', category: 'Bahasa & Runtime', sourcePath: 'bun.gitignore' },
  // Framework & platform
  { id: 'rails', name: 'Rails', category: 'Framework & Platform', sourcePath: 'Rails.gitignore' },
  { id: 'laravel', name: 'Laravel', category: 'Framework & Platform', sourcePath: 'Laravel.gitignore' },
  { id: 'nextjs', name: 'Next.js', category: 'Framework & Platform', sourcePath: 'Nextjs.gitignore' },
  { id: 'angular', name: 'Angular', category: 'Framework & Platform', sourcePath: 'Angular.gitignore' },
  { id: 'nestjs', name: 'NestJS', category: 'Framework & Platform', sourcePath: 'Nestjs.gitignore' },
  { id: 'flutter', name: 'Flutter', category: 'Framework & Platform', sourcePath: 'Flutter.gitignore' },
  { id: 'android', name: 'Android', category: 'Framework & Platform', sourcePath: 'Android.gitignore' },
  { id: 'unity', name: 'Unity', category: 'Framework & Platform', sourcePath: 'Unity.gitignore' },
  { id: 'unreal-engine', name: 'Unreal Engine', category: 'Framework & Platform', sourcePath: 'UnrealEngine.gitignore' },
  { id: 'godot', name: 'Godot', category: 'Framework & Platform', sourcePath: 'Godot.gitignore' },
  { id: 'terraform', name: 'Terraform', category: 'Framework & Platform', sourcePath: 'Terraform.gitignore' },
  { id: 'maven', name: 'Maven', category: 'Framework & Platform', sourcePath: 'Maven.gitignore' },
  { id: 'gradle', name: 'Gradle', category: 'Framework & Platform', sourcePath: 'Gradle.gitignore' },
  { id: 'jekyll', name: 'Jekyll', category: 'Framework & Platform', sourcePath: 'Jekyll.gitignore' },
  { id: 'wordpress', name: 'WordPress', category: 'Framework & Platform', sourcePath: 'WordPress.gitignore' },
  { id: 'symfony', name: 'Symfony', category: 'Framework & Platform', sourcePath: 'Symfony.gitignore' },
  { id: 'firebase', name: 'Firebase', category: 'Framework & Platform', sourcePath: 'Firebase.gitignore' },
  // Editor & IDE
  { id: 'vscode', name: 'VS Code', category: 'Editor & IDE', sourcePath: 'Global/VisualStudioCode.gitignore' },
  { id: 'jetbrains', name: 'JetBrains', category: 'Editor & IDE', sourcePath: 'Global/JetBrains.gitignore' },
  { id: 'vim', name: 'Vim', category: 'Editor & IDE', sourcePath: 'Global/Vim.gitignore' },
  { id: 'emacs', name: 'Emacs', category: 'Editor & IDE', sourcePath: 'Global/Emacs.gitignore' },
  { id: 'sublime-text', name: 'Sublime Text', category: 'Editor & IDE', sourcePath: 'Global/SublimeText.gitignore' },
  { id: 'eclipse', name: 'Eclipse', category: 'Editor & IDE', sourcePath: 'Global/Eclipse.gitignore' },
  { id: 'netbeans', name: 'NetBeans', category: 'Editor & IDE', sourcePath: 'Global/NetBeans.gitignore' },
  { id: 'xcode', name: 'Xcode', category: 'Editor & IDE', sourcePath: 'Global/Xcode.gitignore' },
  { id: 'cursor', name: 'Cursor', category: 'Editor & IDE', sourcePath: 'Global/Cursor.gitignore' },
  // Sistem operasi
  { id: 'macos', name: 'macOS', category: 'Sistem Operasi', sourcePath: 'Global/macOS.gitignore' },
  { id: 'windows', name: 'Windows', category: 'Sistem Operasi', sourcePath: 'Global/Windows.gitignore' },
  { id: 'linux', name: 'Linux', category: 'Sistem Operasi', sourcePath: 'Global/Linux.gitignore' },
];
