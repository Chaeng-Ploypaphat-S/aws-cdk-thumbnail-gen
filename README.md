Hands-on AWS CDK learning repository.

# AWS Cloud Development Kit (CDK): Cloud Infrastructure & Serverless Projects

- Followed the “AWS Cloud Development Kit: Define & Provision Cloud Infrastructure & Serverless Projects in Code via AWS CloudFormation” course on Udemy. [Link to the course](https://www.udemy.com/course/aws-cdk-masterclass-build-aws-cloud-infrastructures/?couponCode=KEEPLEARNING)
- Learned how to construct thumbnails from uploaded images to S3

✅ Learning
- AWS CDK
- AWS Lambda, Lambda Layers
- S3
- DynamoDB
- API Gateway
- REST API

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [AWS CLI](https://aws.amazon.com/cli/) configured with credentials (`aws configure`)
- [AWS CDK CLI](https://docs.aws.amazon.com/cdk/v2/guide/getting_started.html) installed globally

```bash
npm install -g aws-cdk
```

### Setup

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/Chaeng-Ploypaphat-S/aws-cdk-thumbnail-gen.git
cd aws-cdk-thumbnail-gen
npm install
```

2. Bootstrap your AWS environment (only needed once per account/region):

```bash
cdk bootstrap
```

3. Build and deploy the stack:

```bash
npm run build
cdk deploy
```

The deploy output will include the API Gateway endpoint URL.

### Tear Down

To avoid ongoing AWS charges, destroy the stack when done:

```bash
cdk destroy
```
