import { EmailBrand, main, container, h1, text, footer, button } from './brand'
import * as React from 'react'

import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Text,
} from '@react-email/components'

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({
  siteName,
  confirmationUrl,
}: RecoveryEmailProps) => (
  <Html lang="pt-BR" dir="ltr">
    <Head />
    <Preview>Recupere seu acesso à {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <EmailBrand />
        <Heading style={h1}>Recuperar acesso</Heading>
        <Text style={text}>
          Recebemos uma solicitação para alterar sua senha na {siteName}. Use o botão abaixo para definir uma nova senha.
        </Text>
        <Button className="dm-btn" style={button} href={confirmationUrl}>
          Definir nova senha
        </Button>
        <Text style={footer}>
          Se você não solicitou esta alteração, ignore este e-mail. Sua senha continuará a mesma.
        </Text>
      </Container>
    </Body>
  </Html>
)

export default RecoveryEmail

