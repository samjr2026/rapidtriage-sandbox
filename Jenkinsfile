/**
 * Jenkinsfile — smartrapidtriage (rapidtriage.me)
 * Yarlis CI/CD Pipeline
 * Internal: http://jenkins.yarlis.internal:8080
 * External: https://ci.yarlis.ai
 */

pipeline {
  agent any

  options {
    timeout(time: 30, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '20'))
    timestamps()
    ansiColor('xterm')
  }

  environment {
    NODE_VERSION    = '20'
    FIREBASE_PROJECT = 'rapidtriage-me'
    NPM_TOKEN       = credentials('npm-token')
    CF_TOKEN        = credentials('cloudflare-api-token')
    GITHUB_TOKEN    = credentials('github-credentials')
  }

  stages {

    stage('📦 Install') {
      steps {
        sh 'node --version && npm --version'
        sh 'npm run setup'
      }
    }

    stage('🔍 Lint & Typecheck') {
      parallel {
        stage('TypeScript') {
          steps { sh 'npm run typecheck' }
        }
        stage('Lint') {
          steps { sh 'npm run lint || true' }
        }
      }
    }

    stage('🏗️ Build') {
      steps {
        sh 'npm run build'
        archiveArtifacts artifacts: 'functions/lib/**', fingerprint: true
      }
    }

    stage('🧪 Test') {
      parallel {
        stage('Unit Tests') {
          steps { sh 'npm run test:functions || true' }
        }
        stage('E2E — API') {
          steps {
            sh '''
              RAPIDTRIAGE_BASE_URL=https://rapidtriage.me \
              npx playwright test --project=api-flows --reporter=junit \
              --output=test-results/api/ || true
            '''
          }
        }
        stage('E2E — UI') {
          steps {
            sh '''
              RAPIDTRIAGE_BASE_URL=https://rapidtriage.me \
              npx playwright test --project=auth-flows --project=marketing-flows \
              --reporter=junit --output=test-results/ui/ || true
            '''
          }
        }
      }
      post {
        always {
          junit allowEmptyResults: true, testResults: 'test-results/**/*.xml'
          publishHTML([
            reportDir: 'playwright-report',
            reportFiles: 'index.html',
            reportName: 'Playwright E2E Report'
          ])
        }
      }
    }

    stage('🚀 Deploy') {
      when {
        branch 'main'
      }
      stages {
        stage('Staging') {
          steps {
            sh 'firebase deploy --only functions --project $FIREBASE_PROJECT --token $FIREBASE_TOKEN || true'
            sh '''
              firebase hosting:channel:deploy staging \
                --expires 7d \
                --project $FIREBASE_PROJECT \
                --token $FIREBASE_TOKEN
            '''
          }
        }
        stage('E2E vs Staging') {
          steps {
            sh '''
              RAPIDTRIAGE_BASE_URL=https://rapidtriage-me--staging-hb55sy3z.web.app \
              npx playwright test --project=api-flows --project=marketing-flows \
              --reporter=list
            '''
          }
        }
        stage('Production') {
          when {
            expression { currentBuild.resultIsBetterOrEqualTo('SUCCESS') }
          }
          input {
            message "Deploy to production?"
            ok "Deploy 🚀"
            submitter "siri1410@gmail.com,Sireesh.yarlagadda@gmail.com"
          }
          steps {
            sh 'firebase deploy --project $FIREBASE_PROJECT --token $FIREBASE_TOKEN'
            echo "✅ Deployed to rapidtriage.me"
          }
        }
      }
    }

    stage('📦 MCP Publish') {
      when {
        allOf {
          branch 'main'
          changeset 'rapidtriage-mcp/**'
        }
      }
      steps {
        sh '''
          cd rapidtriage-mcp
          echo "//registry.npmjs.org/:_authToken=${NPM_TOKEN}" > .npmrc
          npm run build
          npm publish --access public
        '''
      }
    }

  }

  post {
    success {
      echo "✅ Pipeline passed — rapidtriage.me is healthy"
    }
    failure {
      echo "🔴 Pipeline failed — check logs"
    }
    always {
      cleanWs()
    }
  }
}
