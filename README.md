# シュリンプ日誌

iPhoneで使うための静的PWAです。日付、水温、足し水、水換え、メモを保存し、AIへ投げるためのまとめ文を生成できます。

## GitHub Pagesで公開

GitHub CLIを使う場合:

```sh
gh auth login -h github.com
cd /Users/kyosuke/Desktop/VSC/shrimp-care-ai
git init
git config user.name "kyosuke1186"
git config user.email "YOUR_EMAIL@example.com"
git add .
git commit -m "Add shrimp journal PWA"
git branch -M main
gh repo create shrimp-journal --public --source=. --remote=origin --push
gh api --method POST repos/kyosuke1186/shrimp-journal/pages -f "source[branch]=main" -f "source[path]=/"
```

手動で設定する場合:

1. この `shrimp-care-ai` フォルダをGitHubリポジトリへpushする
2. GitHubの `Settings` → `Pages`
3. `Deploy from a branch` を選択
4. Branchを `main`、Folderを `/root` にする
5. 表示されたURLをiPhoneのSafariで開く
6. 共有ボタン → `ホーム画面に追加`

## Googleスプレッドシートバックアップ

バックアップ先:

https://docs.google.com/spreadsheets/d/15Lmy1CxmJ8lcHzxhNwmU4Pq0Sf2ksF-5FYPrFc8JtTU/edit

1. Google Apps Scriptで新しいプロジェクトを作る
2. `apps-script/Code.gs` の内容を貼り付ける
3. `SPREADSHEET_ID` が上のスプレッドシートIDになっていることを確認する
4. `デプロイ` → `新しいデプロイ` → 種類は `ウェブアプリ`
5. 実行ユーザーは `自分`
6. アクセスできるユーザーは `全員`
7. 発行された `/exec` URLをアプリの「Apps Script WebアプリURL」に保存する

アプリの「Apps Script WebアプリURL」にURLを保存すると、日誌保存時に自動バックアップします。
「バックアップ」ボタンでは、端末内の日誌をまとめて再送できます。
